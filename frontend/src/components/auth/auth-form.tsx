'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/analytics';
import clsx from 'clsx';
import { getAuthErrorMessage, loginSchema, signupSchema } from '@/lib/auth';
import { consumeFlashMessage, flashKeys, setFlashMessage } from '@/lib/flash';
import { authRoutes, buildInternalUrl, resolveAuthLandingPath } from '@/lib/routes';
import { isOnboardingComplete, resolveOnboardingResumePath } from '@/lib/onboarding';
import { useLoginMutation, useLogoutMutation, useRegisterMutation } from '@/store/api/authApi';
import { usePasswordStrength, InputField, PasswordField } from './auth-fields';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { BrandLogo } from '@/components/layout/brand-logo';
import type {
  AuthFormProps,
  AuthFormValues,
  LoginFormValues,
  SignupFormValues,
} from '@/types/auth';

export function AuthForm({ mode, initialEmail = '', initialMessage, nextPath, plan, billingPeriod }: AuthFormProps) {
  const isSignup = mode === 'signup';
  const isLogin = mode === 'login';
  const isAdmin = mode === 'admin';
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formNotice, setFormNotice] = useState<string | undefined>(initialMessage);
  const [registerAccount] = useRegisterMutation();

  // Admin sign-in is a separate, unadvertised surface behind its own rate limits, and
  // locking the operator out of the console when Cloudflare is unreachable would be worse
  // than the bot risk it removes. The two customer-facing forms carry the challenge.
  const captchaSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';
  const showCaptcha = !isAdmin && Boolean(captchaSiteKey);
  const captchaRef = useRef<TurnstileInstance | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);
  const [loginAccount] = useLoginMutation();
  const [logoutAccount] = useLogoutMutation();

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(isSignup ? signupSchema : loginSchema) as any,
    mode: 'onTouched',
    defaultValues: {
      fullName: '',
      firstName: '',
      lastName: '',
      email: initialEmail,
      password: '',
    },
  });

  const { register, handleSubmit, formState, setError, setFocus, watch } = form;
  const emailValue = (watch('email') ?? '').trim();
  const passwordValue = watch('password') ?? '';
  const passwordStrength = usePasswordStrength(passwordValue);
  const forgotPasswordHref = buildInternalUrl(authRoutes.userForgotPassword, {
    email: emailValue || undefined,
    portal: isAdmin ? 'admin' : undefined,
  });

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.login);
    if (nextMessage) {
      setFormNotice((current) => current ?? nextMessage);
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  async function handleAdminLockout(userEmail: string) {
    try {
      await logoutAccount().unwrap();
    } catch {
      // The backend may already have cleared the session.
    }

    const message = 'Admin access is required for this login.';
    setFormNotice(message);
    toast.error(message);
    setError('email', { type: 'manual', message: `${userEmail} is not an admin account.` });
  }

  async function handleUserLockout(userEmail: string) {
    try {
      await logoutAccount().unwrap();
    } catch {
      // The backend may already have cleared the session.
    }

    const message = 'Please use the admin login for administrator accounts.';
    setFormNotice(message);
    toast.error(message);
    setError('email', { type: 'manual', message: `${userEmail} must sign in through admin login.` });
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormNotice(undefined);

    try {
      if (isSignup) {
        const fullName = [values.firstName?.trim(), values.lastName?.trim()].filter(Boolean).join(' ');
        const payload: SignupFormValues = {
          fullName,
          email: values.email,
          password: values.password,
          turnstileToken: captchaToken,
          // Carried from the pricing page so the account starts its trial on the plan the
          // person actually picked, rather than on the old free default.
          ...(plan ? { plan, billingPeriod: billingPeriod ?? 'annual' } : {}),
        };
        await registerAccount(payload).unwrap();
        trackEvent('signed_up');
        const nextMessage = 'Verification code sent. Check your email to activate your account.';
        setFlashMessage(flashKeys.verifyEmail, nextMessage);
        const verifyPath = buildInternalUrl(authRoutes.userVerifyEmail, {
          returnTo: nextPath && nextPath !== authRoutes.dashboard ? nextPath : undefined,
        });
        router.replace(verifyPath);
        return;
      }

      const payload: LoginFormValues = {
        email: values.email,
        password: values.password,
        portal: isAdmin ? 'admin' : 'user',
        turnstileToken: captchaToken,
      };
      const response = await loginAccount(payload).unwrap();
      const isAdminAccount = Boolean(response.user?.isAdmin);
      if (!response.pendingVerification) {
        trackEvent('signed_in', { method: isAdminAccount ? 'admin' : 'password' });
      }

      if (response.pendingVerification) {
        const message = response.message ?? 'Please verify your email first. We sent a new verification code to your inbox.';
        setFlashMessage(flashKeys.verifyEmail, message);
        toast.info(message);
        const verifyPath = buildInternalUrl(authRoutes.userVerifyEmail, {
          returnTo: nextPath && nextPath !== authRoutes.dashboard ? nextPath : undefined,
        });
        router.replace(verifyPath);
        return;
      }

      if (response.mfaChallengeRequired) {
        const message = response.message ?? 'Enter your MFA code to continue signing in.';
        setFlashMessage(flashKeys.verifyMfaLogin, message);
        const verifyMfaPath = buildInternalUrl(authRoutes.userVerifyMfaLogin, {
          returnTo: nextPath ?? undefined,
        });
        router.replace(verifyMfaPath);
        return;
      }

      if (response.loginChallengeRequired) {
        const message = response.message ?? 'Enter the 6-digit code sent to your email to continue signing in.';
        setFlashMessage(flashKeys.verifyLogin, message);
        const verifyLoginPath = buildInternalUrl(authRoutes.userVerifyLogin, {
          returnTo: nextPath ?? undefined,
        });
        router.replace(verifyLoginPath);
        return;
      }

      if (!isAdmin && isAdminAccount) {
        await handleUserLockout(values.email);
        return;
      }

      if (isAdmin && !isAdminAccount) {
        await handleAdminLockout(values.email);
        return;
      }

      const landingPath = resolveAuthLandingPath(isAdminAccount, nextPath);
      const shouldAcceptInviteBeforeOnboarding = !isAdminAccount && landingPath.startsWith(authRoutes.acceptInvite);
      if (!shouldAcceptInviteBeforeOnboarding) {
        toast.success(response.message ?? 'Login successful.');
      }
      if (!shouldAcceptInviteBeforeOnboarding && !isAdminAccount && !isOnboardingComplete(response.user)) {
        router.replace(resolveOnboardingResumePath(response.user));
        return;
      }
      router.replace(landingPath);
    } catch (error) {
      if (showCaptcha) {
        captchaRef.current?.reset();
        setCaptchaToken(undefined);
      }

      const message = getAuthErrorMessage(error);
      setFormNotice(message);
      toast.error(message);
    }
  });

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing) {
      return;
    }

    const target = event.target as HTMLElement | null;
    const tagName = target?.tagName.toLowerCase();
    if (tagName === 'textarea' || tagName === 'button' || tagName === 'a' || tagName === 'select') {
      return;
    }

    event.preventDefault();
    formRef.current?.requestSubmit();
  }

  const title = isSignup ? 'Save your care plan' : isAdmin ? 'Admin sign in' : 'Sign in to Welluna';
  const subtitle = isSignup
    ? 'Already have an account?'
    : isAdmin
      ? 'Use an approved admin account to continue.'
      : 'Need an account?';
  const subtitleLink = isSignup
    ? { href: buildInternalUrl(authRoutes.userLogin, { returnTo: nextPath }), label: 'Sign in' }
    : isAdmin
      ? { href: authRoutes.userLogin, label: 'Back to user login' }
      : { href: authRoutes.userSignup, label: 'Create one free' };

  return (
    <div data-auth-signup={isSignup ? 'true' : undefined} className={clsx('w-full', isLogin || isSignup ? 'max-w-[672px]' : 'max-w-md', isSignup && '[&_input]:h-[60px] [&_input]:rounded-[8px] [&_input]:border-[#E6EDEB] [&_input]:text-[16px] [&_input]:placeholder:text-[#778E88] [&_label]:text-[14px]')}>
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

      <h2 className={clsx('font-semibold text-[#1E2E28]', (isLogin || isSignup) ? 'text-[36px] tracking-[-0.72px]' : 'font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em]')}>{isLogin ? <>{'Sign in to '}<span className="font-nunito-sans font-bold text-[#108135]" style={{ fontFamily: '"Nunito Sans", var(--font-inter), ui-sans-serif, system-ui, sans-serif', fontWeight: 800 }}>Welluna</span></> : isSignup ? <>Save Your <span className="text-[#108135]">Care Plan</span></> : title}</h2>
      {!isSignup ? <p className="mt-2 text-sm text-[#5C6D5F]">
        {subtitle}{' '}
        <Link href={subtitleLink.href} className="font-medium text-[#315C42] underline underline-offset-2">
          {subtitleLink.label}
        </Link>
      </p> : null}

      {formNotice ? (
        <div className={clsx('mt-6 rounded-xl border px-4 py-3 text-sm leading-6', isAdmin ? 'border-[#E8D2A8] bg-[#FFF9ED] text-[#86621D]' : 'border-[#BFD9C6] bg-[#F3FAF5] text-[#315C42]')}>
          {formNotice}
        </div>
      ) : null}

      <form ref={formRef} className={clsx(isSignup ? 'mt-10 space-y-6' : 'mt-6 space-y-4')} onSubmit={onSubmit} onKeyDown={handleFormKeyDown} noValidate>
        {isSignup ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              id="firstName"
              label="First name"
              type="text"
              autoComplete="given-name"
              placeholder="First name"
              error={formState.errors.firstName?.message as string | undefined}
              register={register}
            />
            <InputField
              id="lastName"
              label="Last name"
              type="text"
              autoComplete="family-name"
              placeholder="Last name"
              error={formState.errors.lastName?.message as string | undefined}
              register={register}
            />
          </div>
        ) : null}

        <InputField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="Enter email here"
          error={formState.errors.email?.message as string | undefined}
          register={register}
        />

        <PasswordField
          name="password"
          label="Password"
          error={formState.errors.password?.message as string | undefined}
          register={register}
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword((value) => !value)}
          strength={isSignup ? passwordStrength : undefined}
        />

        {!isSignup ? (
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 text-[14px] font-medium text-[#1E2E28]">
              <input id="remember-me" type="checkbox" className="h-3 w-3 accent-[#108135]" />
              <label htmlFor="remember-me">Remember me</label>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <Link
                href={forgotPasswordHref}
                className="text-sm font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4"
              >
                Forgot password?
              </Link>
            </div>
          </div>
        ) : null}

        {showCaptcha ? (
          <div className="mt-1">
            <Turnstile
              ref={captchaRef}
              siteKey={captchaSiteKey}
              options={{ theme: 'light' }}
              onSuccess={setCaptchaToken}
              onExpire={() => setCaptchaToken(undefined)}
              onError={() => setCaptchaToken(undefined)}
            />
          </div>
        ) : null}

        <button
          type="submit"
          disabled={formState.isSubmitting || (showCaptcha && !captchaToken)}
          className={clsx('mt-1 w-full rounded-[8px] bg-[#108135] px-4 text-[16px] font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75', isSignup ? 'h-[54px]' : 'h-12')}
        >
          {formState.isSubmitting
            ? 'Please wait...'
            : isSignup
              ? 'Create account'
              : isAdmin
                ? 'Continue to admin'
                : 'Sign in'}
        </button>
      </form>

      {isAdmin ? (
        <p className="mt-5 text-center text-sm leading-6 text-[#5C6D5F]">
          Need user access instead?{' '}
          <Link href={authRoutes.userLogin} className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
            Sign in as a user
          </Link>
        </p>
      ) : isSignup ? (
        <div className="mt-5">
          <p className="text-center text-xs leading-6 text-[#5C6D5F]">
            By continuing you agree to our{' '}
            <Link href="/terms" className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="mt-5">
          <p className="text-center text-xs leading-6 text-[#5C6D5F]">
            By continuing you agree to our{' '}
            <Link href="/terms" className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}
