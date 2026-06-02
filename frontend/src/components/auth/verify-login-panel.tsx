'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { getAuthErrorMessage, verifyLoginSchema } from '@/lib/auth';
import { isOnboardingComplete, resolveOnboardingResumePath } from '@/lib/onboarding';
import { authRoutes, resolveAuthLandingPath } from '@/lib/routes';
import { useVerifyLoginMutation } from '@/store/api/authApi';
import type { VerifyLoginFormValues, VerifyLoginPanelProps } from '@/types/auth';
import { InputField, MfaFields } from './auth-fields';

export function VerifyLoginPanel({ initialMessage, nextPath }: VerifyLoginPanelProps) {
  const router = useRouter();
  const isAdminReturn = nextPath === 'adminDashboard';
  const [verifyLogin, { isLoading }] = useVerifyLoginMutation();
  const [message, setMessage] = useState<string>(
    initialMessage ?? 'Enter the 6-digit code we sent to your email to finish signing in.',
  );
  const [showMfa, setShowMfa] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const redirectTimer = useRef<number | null>(null);
  const hasShownInitialToast = useRef(false);

  const form = useForm<VerifyLoginFormValues>({
    resolver: zodResolver(verifyLoginSchema) as any,
    mode: 'onTouched',
    defaultValues: {
      code: '',
      totpCode: '',
      backupCode: '',
    },
  });

  const { register, handleSubmit, formState, setError, setFocus } = form;

  useEffect(() => {
    if (initialMessage && !hasShownInitialToast.current) {
      hasShownInitialToast.current = true;
      toast.info(initialMessage);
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

  const onSubmit = handleSubmit(async (values) => {
    setStatus('loading');

    try {
      const response = await verifyLogin(values).unwrap();

      if (response.mfaRequired) {
        const nextMessage = response.message ?? 'Enter your MFA code to continue.';
        setStatus('idle');
        setShowMfa(true);
        setMessage(nextMessage);
        setError('totpCode', { type: 'manual', message: nextMessage });
        setFocus('totpCode');
        toast.info(nextMessage);
        return;
      }

      const nextMessage = response.message ?? 'Login successful.';
      setStatus('success');
      setMessage(nextMessage);
      toast.success(nextMessage);

      const nextDestination =
        response.user && !response.user.isAdmin && !isOnboardingComplete(response.user)
          ? resolveOnboardingResumePath(response.user)
          : resolveAuthLandingPath(Boolean(response.user?.isAdmin), nextPath);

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
    <div className="w-full max-w-md">
      <Link
        href="/"
        className="mb-8 inline-block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em] lg:hidden"
        aria-label="KinCare home"
      >
        <span className="font-semibold text-[#7BAE8A]">Kin</span>
        <span className="font-normal text-[#1A2E22]">Care</span>
      </Link>

      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
        Confirm this sign in
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        We sent a 6-digit code to your email. Enter it below to finish logging in securely.
      </p>

      <div
        className={[
          'mt-6 rounded-2xl border px-4 py-3 text-sm leading-6',
          status === 'success'
            ? 'border-[#dbe7dd] bg-[#f4f8f5] text-[#28503a]'
            : status === 'error'
              ? 'border-[#f2d3cb] bg-[#fdf4f2] text-[#7a3d32]'
              : 'border-[#e8e0d8] bg-[#fffdfb] text-[#5C6D5F]',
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

        {showMfa ? <MfaFields register={register} errors={formState.errors} /> : null}

        {!showMfa ? (
          <button
            type="button"
            onClick={() => setShowMfa((value) => !value)}
            className="text-sm font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4"
          >
            Use MFA code
          </button>
        ) : null}

        <button
          type="submit"
          disabled={isLoading || formState.isSubmitting}
          className="mt-1 h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Verifying...' : 'Continue to workspace'}
        </button>
      </form>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Link
          href={isAdminReturn ? authRoutes.adminLogin : authRoutes.userLogin}
          className="inline-flex h-12 items-center justify-center rounded-full bg-[#7BAE8A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79]"
        >
          Back to login
        </Link>
        <Link
          href={authRoutes.userForgotPassword}
          className="inline-flex h-12 items-center justify-center rounded-full border border-[#e6ddd3] px-5 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#faf7f3]"
        >
          Forgot password?
        </Link>
      </div>
    </div>
  );
}
