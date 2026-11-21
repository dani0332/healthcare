'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { consumeFlashMessage, flashKeys, setFlashMessage } from '@/lib/flash';
import { getAuthErrorMessage, verifyLoginMfaSchema } from '@/lib/auth';
import { authRoutes, buildInternalUrl, resolveAuthLandingPath } from '@/lib/routes';
import { useVerifyLoginMfaMutation } from '@/store/api/authApi';
import { BrandLogo } from '@/components/layout/brand-logo';
import type { VerifyLoginMfaFormValues, VerifyLoginMfaPanelProps } from '@/types/auth';
import { MfaFields } from './auth-fields';
import { navigateAfterAuth } from '@/lib/auth-landing';

export function VerifyLoginMfaPanel({ initialMessage, nextPath }: VerifyLoginMfaPanelProps) {
  const router = useRouter();
  const isAdminReturn = nextPath === 'adminDashboard' || nextPath?.startsWith('/admin');
  const [verifyLoginMfa, { isLoading }] = useVerifyLoginMfaMutation();
  const [message, setMessage] = useState<string>(
    initialMessage ?? (isAdminReturn ? 'Enter your MFA code to continue to the admin dashboard.' : 'Enter your MFA code to continue. After that, we will ask for the email code sent to your inbox.'),
  );
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const redirectTimer = useRef<number | null>(null);
  const hasShownInitialToast = useRef(false);

  const form = useForm<VerifyLoginMfaFormValues>({
    resolver: zodResolver(verifyLoginMfaSchema) as any,
    mode: 'onTouched',
    defaultValues: {
      totpCode: '',
      backupCode: '',
    },
  });

  const { register, handleSubmit, formState, setError, setFocus } = form;

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.verifyMfaLogin);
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

  const onSubmit = handleSubmit(async (values) => {
    setStatus('loading');

    try {
      const response = await verifyLoginMfa(values).unwrap();
      const nextMessage = response.message ?? (response.loginChallengeRequired ? 'MFA accepted. We sent a 6-digit code to your email.' : 'MFA accepted. Login successful.');
      setStatus('success');
      setMessage(nextMessage);

      const destination = response.loginChallengeRequired
        ? buildInternalUrl(authRoutes.userVerifyLogin, { returnTo: nextPath ?? undefined })
        : resolveAuthLandingPath(Boolean(response.user?.isAdmin), nextPath);
      const shouldAcceptInviteBeforeOnboarding = !response.user?.isAdmin && destination.startsWith(authRoutes.acceptInvite);
      if (!shouldAcceptInviteBeforeOnboarding) {
        toast.success(nextMessage);
      }

      if (response.loginChallengeRequired) {
        setFlashMessage(flashKeys.verifyLogin, nextMessage);
      }

      redirectTimer.current = window.setTimeout(() => {
        navigateAfterAuth(destination, (path) => router.replace(path));
      }, 1200);
    } catch (error) {
      const nextMessage = getAuthErrorMessage(error, 'We could not verify this MFA code.');
      setStatus('error');
      setMessage(nextMessage);
      setError('totpCode', { type: 'manual', message: nextMessage });
      setFocus('totpCode');
      toast.error(nextMessage);
    }
  });

  return (
    <div className="w-full max-w-[672px]">
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

      <h2 className="text-[36px] font-semibold tracking-[-0.72px] text-[#1E2E28]">
        Confirm with MFA
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        {isAdminReturn
          ? 'Enter your authenticator code or backup code to continue securely.'
          : 'Enter your authenticator code or backup code. Once that passes, we will send you to the email verification step.'}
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
        <MfaFields register={register} errors={formState.errors} />

        <button
          type="submit"
          disabled={isLoading || formState.isSubmitting}
          className="mt-1 h-12 w-full rounded-[8px] bg-[#108135] px-4 text-[16px] font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Verifying...' : isAdminReturn ? 'Continue to admin' : 'Continue to email verification'}
        </button>
      </form>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Link
          href={isAdminReturn ? authRoutes.adminLogin : authRoutes.userLogin}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-[8px] bg-[#108135] px-3 py-2 text-[16px] font-medium text-white transition-colors hover:bg-[#0D6D2D]"
        >
          Back to login
        </Link>
        <Link
          href={authRoutes.userForgotPassword}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-[8px] border border-[#E6EDEB] px-3 py-2 text-[16px] font-medium text-[#1E2E28] transition hover:bg-[#F4F8F5]"
        >
          Forgot password?
        </Link>
      </div>
    </div>
  );
}
