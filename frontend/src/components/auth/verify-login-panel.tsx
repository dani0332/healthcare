'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { consumeFlashMessage, flashKeys } from '@/lib/flash';
import { getAuthErrorMessage, verifyLoginSchema } from '@/lib/auth';
import { isOnboardingComplete, resolveOnboardingResumePath } from '@/lib/onboarding';
import { authRoutes, resolveAuthLandingPath } from '@/lib/routes';
import { useResendLoginCodeMutation, useVerifyLoginMutation } from '@/store/api/authApi';
import { BrandLogo } from '@/components/layout/brand-logo';
import type { VerifyLoginFormValues, VerifyLoginPanelProps } from '@/types/auth';
import { InputField } from './auth-fields';

export function VerifyLoginPanel({ initialMessage, nextPath }: VerifyLoginPanelProps) {
  const router = useRouter();
  const isAdminReturn = nextPath === 'adminDashboard' || nextPath?.startsWith('/admin');
  const [verifyLogin, { isLoading }] = useVerifyLoginMutation();
  const [resendLoginCode, resendState] = useResendLoginCodeMutation();
  const [resendCooldown, setResendCooldown] = useState(60);
  const [message, setMessage] = useState<string>(
    initialMessage ?? 'Enter the 6-digit code we sent to your email to finish signing in.',
  );
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const redirectTimer = useRef<number | null>(null);
  const hasShownInitialToast = useRef(false);

  const form = useForm<VerifyLoginFormValues>({
    resolver: zodResolver(verifyLoginSchema) as any,
    mode: 'onTouched',
    defaultValues: {
      code: '',
    },
  });

  const { register, handleSubmit, formState, setError, setFocus } = form;

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.verifyLogin);
    if (nextMessage && !hasShownInitialToast.current) {
      hasShownInitialToast.current = true;
      setMessage(nextMessage);
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        window.clearTimeout(redirectTimer.current);
        redirectTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setInterval(() => setResendCooldown((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  async function handleResend() {
    try {
      const response = await resendLoginCode().unwrap();
      const nextMessage = response.message ?? 'A new sign-in code was sent to your email.';
      setStatus('idle');
      setMessage(nextMessage);
      setResendCooldown(60);
      toast.success(nextMessage);
    } catch (error) {
      const nextMessage = getAuthErrorMessage(error, 'We could not resend your sign-in code.');
      setStatus('error');
      setMessage(nextMessage);
      toast.error(nextMessage);
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    setStatus('loading');

    try {
      const response = await verifyLogin(values).unwrap();

      const nextMessage = response.message ?? 'Login successful.';
      setStatus('success');
      setMessage(nextMessage);

      const destination = resolveAuthLandingPath(Boolean(response.user?.isAdmin), nextPath);
      const shouldAcceptInviteBeforeOnboarding = !response.user?.isAdmin && destination.startsWith(authRoutes.acceptInvite);
      if (!shouldAcceptInviteBeforeOnboarding) {
        toast.success(nextMessage);
      }
      const nextDestination =
        shouldAcceptInviteBeforeOnboarding
          ? destination
          : response.user && !response.user.isAdmin && !isOnboardingComplete(response.user)
          ? resolveOnboardingResumePath(response.user)
          : destination;

      redirectTimer.current = window.setTimeout(() => {
        router.replace(nextDestination);
      }, 1200);
    } catch (error) {
      const nextMessage = getAuthErrorMessage(error, 'We could not verify this login code.');
      setStatus('error');
      setMessage(nextMessage);
      setError('code', { type: 'manual', message: nextMessage });
      setFocus('code');
      toast.error(nextMessage);
    }
  });

  return (
    <div className="w-full max-w-[672px]">
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

      <h2 className="text-[36px] font-semibold tracking-[-0.72px] text-[#1E2E28]">
        Confirm this sign in
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        Enter the 6-digit code from your email to finish logging in securely.
      </p>

      <div
        className={[
          'mt-6 rounded-xl border px-4 py-3 text-sm leading-6',
          status === 'success'
            ? 'border-[#D5E8DA] bg-[#EBF4EE] text-[#315C42]'
            : status === 'error'
              ? 'border-[#f2d3cb] bg-[#fdf4f2] text-[#7a3d32]'
              : 'border-[#E6EDEB] bg-[#F6FAF7] text-[#5C6D5F]',
        ].join(' ')}
      >
        {message}
      </div>

      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        <InputField
          id="code"
          label="Login verification code"
          type="text"
          autoComplete="one-time-code"
          placeholder="123456"
          error={formState.errors.code?.message as string | undefined}
          register={register}
        />

        <button
          type="submit"
          disabled={isLoading || formState.isSubmitting}
          className="mt-1 h-12 w-full rounded-[8px] bg-[#108135] px-4 text-[18px] font-semibold text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Verifying...' : 'Continue'}
        </button>

        <div className="text-center text-sm text-[#5C6D5F]">
          Didn&apos;t receive a code?{' '}
          <button
            type="button"
            onClick={handleResend}
            disabled={resendState.isLoading || resendCooldown > 0}
            className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
          >
            {resendState.isLoading ? 'Sending...' : resendCooldown > 0 ? `Send again in ${resendCooldown}s` : 'Send code again'}
          </button>
        </div>
      </form>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Link
          href={isAdminReturn ? authRoutes.adminLogin : authRoutes.userLogin}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-[8px] bg-[#108135] px-3 py-2 text-[18px] font-semibold text-white transition-colors hover:bg-[#0D6D2D]"
        >
          Back to login
        </Link>
        <Link
          href={authRoutes.userForgotPassword}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-[8px] border border-[#E6EDEB] px-3 py-2 text-[18px] font-semibold text-[#1E2E28] transition hover:bg-[#F4F8F5]"
        >
          Forgot password?
        </Link>
      </div>
    </div>
  );
}
