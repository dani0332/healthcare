'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import clsx from 'clsx';
import { getAuthErrorMessage, loginSchema, signupSchema } from '@/lib/auth';
import { authRoutes, resolveAuthLandingPath } from '@/lib/routes';
import { isOnboardingComplete, resolveOnboardingResumePath } from '@/lib/onboarding';
import { useLoginMutation, useLogoutMutation, useRegisterMutation } from '@/store/api/authApi';
import { usePasswordStrength, InputField, MfaFields, PasswordField } from './auth-fields';
import type {
  AuthFormProps,
  AuthFormValues,
  LoginFormValues,
  SignupFormValues,
} from '@/types/auth';

export function AuthForm({ mode, initialEmail = '', initialMessage, nextPath }: AuthFormProps) {
  const isSignup = mode === 'signup';
  const isAdmin = mode === 'admin';
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showMfa, setShowMfa] = useState(false);
  const [formNotice, setFormNotice] = useState<string | undefined>(initialMessage);
  const [registerAccount] = useRegisterMutation();
  const [loginAccount] = useLoginMutation();
  const [logoutAccount] = useLogoutMutation();

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(isSignup ? signupSchema : loginSchema) as any,
    mode: 'onTouched',
    defaultValues: {
      fullName: '',
      email: initialEmail,
      password: '',
      totpCode: '',
      backupCode: '',
    },
  });

  const { register, handleSubmit, formState, setError, setFocus, watch } = form;
  const passwordValue = watch('password') ?? '';
  const passwordStrength = usePasswordStrength(passwordValue);

  useEffect(() => {
    if (initialMessage) {
      toast.info(initialMessage);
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
        const payload: SignupFormValues = {
          fullName: values.fullName ?? '',
          email: values.email,
          password: values.password,
        };
        const response = await registerAccount(payload).unwrap();
        toast.success(response.message ?? 'Account created. Check your email to verify your account.');
        router.replace(authRoutes.userVerifyEmail);
        return;
      }

      const payload: LoginFormValues = {
        email: values.email,
        password: values.password,
        portal: isAdmin ? 'admin' : 'user',
        totpCode: values.totpCode,
        backupCode: values.backupCode,
      };
      const response = await loginAccount(payload).unwrap();
      const isAdminAccount = Boolean(response.user?.isAdmin);

      if (response.mfaRequired) {
        const message = response.message ?? 'MFA code is required to continue.';
        setFormNotice(message);
        setShowMfa(true);
        setError('totpCode', { type: 'manual', message });
        toast.info(message);
        setFocus('totpCode');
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

      toast.success(response.message ?? 'Login successful.');
      if (!isAdminAccount && !isOnboardingComplete(response.user)) {
        router.replace(resolveOnboardingResumePath(response.user));
        return;
      }
      router.replace(resolveAuthLandingPath(isAdminAccount, nextPath));
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setFormNotice(message);
      toast.error(message);
    }
  });

  const title = isSignup ? 'Save your care plan' : isAdmin ? 'Admin sign in' : 'Sign in to KinCare';
  const subtitle = isSignup
    ? 'Already have an account?'
    : isAdmin
      ? 'Use an approved admin account to continue.'
      : 'Need an account?';
  const subtitleLink = isSignup
    ? { href: authRoutes.userLogin, label: 'Sign in' }
    : isAdmin
      ? { href: authRoutes.userLogin, label: 'Back to user login' }
      : { href: authRoutes.userSignup, label: 'Create one free' };

  const shouldShowMfaSection = !isSignup && (showMfa || Boolean(formState.errors.totpCode?.message) || Boolean(formState.errors.backupCode?.message));

  return (
    <div className="w-full max-w-md">
      <Link href="/" className="mb-8 inline-block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em] lg:hidden" aria-label="KinCare home">
        <span className="font-semibold text-[#7BAE8A]">Kin</span>
        <span className="font-normal text-[#1A2E22]">Care</span>
      </Link>

      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">{title}</h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        {subtitle}{' '}
        <Link href={subtitleLink.href} className="font-medium text-[#4A7A5C] underline underline-offset-2">
          {subtitleLink.label}
        </Link>
      </p>

      {formNotice ? (
        <div className={clsx('mt-6 rounded-2xl border px-4 py-3 text-sm leading-6', isAdmin ? 'border-[#f2d9ae] bg-[#fff8ec] text-[#8b5e18]' : 'border-[#f2d3cb] bg-[#fdf4f2] text-[#7a3d32]')}>
          {formNotice}
        </div>
      ) : null}

      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        {isSignup ? (
          <InputField
            id="fullName"
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Fatima Khan"
            error={formState.errors.fullName?.message as string | undefined}
            register={register}
          />
        ) : null}

        <InputField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="fatima@example.com"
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

        {!isSignup && !isAdmin ? (
          <div className="flex items-center justify-between pt-1">
            <Link
              href={authRoutes.userForgotPassword}
              className="text-sm font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4"
            >
              Forgot password?
            </Link>
          </div>
        ) : null}

        {!isSignup ? (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowMfa((value) => !value)}
              className="text-sm font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4"
            >
              {showMfa ? 'Hide MFA fields' : 'Use MFA code'}
            </button>
          </div>
        ) : null}

        {shouldShowMfaSection ? <MfaFields register={register} errors={formState.errors} /> : null}

        <button
          type="submit"
          disabled={formState.isSubmitting}
          className="mt-1 h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79] disabled:cursor-wait disabled:opacity-75"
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
          <Link href={authRoutes.userLogin} className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
            Sign in as a user
          </Link>
        </p>
      ) : isSignup ? (
        <div className="mt-5 space-y-3">
          <p className="text-center text-sm leading-6 text-[#5C6D5F]">
            Need admin access?{' '}
            <Link href={authRoutes.adminLogin} className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
              Sign in as admin
            </Link>
          </p>
          <p className="text-center text-xs leading-6 text-[#8A9A8D]">
            By continuing you agree to our{' '}
            <Link href="/terms" className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <p className="text-center text-sm leading-6 text-[#5C6D5F]">
            Need admin access?{' '}
            <Link href={authRoutes.adminLogin} className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
              Sign in as admin
            </Link>
          </p>
          <p className="text-center text-xs leading-6 text-[#8A9A8D]">
            By continuing you agree to our{' '}
            <Link href="/terms" className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}
