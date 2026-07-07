'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { consumeFlashMessage, flashKeys } from '@/lib/flash';
import { verifyEmailSchema, getAuthErrorMessage } from '@/lib/auth';
import { authRoutes, resolveAuthLandingPath } from '@/lib/routes';
import { isOnboardingComplete, resolveOnboardingResumePath } from '@/lib/onboarding';
import { useVerifyEmailMutation } from '@/store/api/authApi';
import { BrandLogo } from '@/components/layout/brand-logo';
import type { VerifyEmailFormValues, VerifyEmailPanelProps } from '@/types/auth';
import { InputField } from './auth-fields';

const POST_ONBOARDING_DESTINATION_KEY = 'Welluna:post-onboarding-destination';
const VERIFICATION_SENT_MESSAGE = 'Verification code sent. Check your email to activate your account.';

function normalizeVerifyEmailMessage(value: string | undefined) {
  if (!value) {
    return value;
  }

  return value.toLowerCase().includes('registration completed') ? VERIFICATION_SENT_MESSAGE : value;
}

export function VerifyEmailPanel({ code, token, initialMessage, nextPath }: VerifyEmailPanelProps) {
  const router = useRouter();
  const [verifyEmail, { isLoading }] = useVerifyEmailMutation();
  const [message, setMessage] = useState<string>(
    normalizeVerifyEmailMessage(initialMessage) ?? 'Enter the 6-digit code sent to your email.',
  );
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(code || token ? 'loading' : 'idle');
  const redirectTimer = useRef<number | null>(null);
  const autoSubmitted = useRef(false);

  const form = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    mode: 'onTouched',
    defaultValues: {
      code: code ?? token ?? '',
    },
  });

  const { register, handleSubmit, formState, setError, setFocus } = form;

  useEffect(() => {
    const nextMessage = normalizeVerifyEmailMessage(initialMessage ?? consumeFlashMessage(flashKeys.verifyEmail));
    if (nextMessage) {
      setMessage(nextMessage);
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  const onSubmit = handleSubmit(async (values) => {
    setStatus('loading');

    try {
      const response = await verifyEmail({ code: values.code }).unwrap();
      const nextMessage = response.message ?? 'Email verified successfully. Taking you to your setup.';
      setStatus('success');
      setMessage(nextMessage);

      const destination = resolveAuthLandingPath(Boolean(response.user?.isAdmin), nextPath);
      const shouldAcceptInviteBeforeOnboarding = !response.user?.isAdmin && destination.startsWith(authRoutes.acceptInvite);
      if (!shouldAcceptInviteBeforeOnboarding) {
        toast.success(nextMessage);
      }
      const redirectPath =
        shouldAcceptInviteBeforeOnboarding
          ? destination
          : response.user && !response.user.isAdmin && !isOnboardingComplete(response.user)
          ? resolveOnboardingResumePath(response.user)
          : response.user?.isAdmin
            ? authRoutes.adminDashboard
            : destination;

      if (response.user && !response.user.isAdmin && !isOnboardingComplete(response.user) && destination !== authRoutes.dashboard && !shouldAcceptInviteBeforeOnboarding) {
        window.sessionStorage.setItem(POST_ONBOARDING_DESTINATION_KEY, destination);
      }

      redirectTimer.current = window.setTimeout(() => {
        router.replace(redirectPath);
      }, 1400);
    } catch (error) {
      const nextMessage = getAuthErrorMessage(error, 'We could not verify your email. The code may have expired.');
      setStatus('error');
      setMessage(nextMessage);
      setError('code', { type: 'manual', message: nextMessage });
      setFocus('code');
      toast.error(nextMessage);
    }
  });

  useEffect(() => {
    if (autoSubmitted.current) {
      return;
    }

    const initialCode = code ?? token;
    if (!initialCode) {
      return;
    }

    autoSubmitted.current = true;
    void onSubmit();
  }, [code, onSubmit, token]);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        window.clearTimeout(redirectTimer.current);
        redirectTimer.current = null;
      }
    };
  }, []);

  return (
    <div className="w-full max-w-md">
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
        Verify email
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        We sent a 6-digit verification code to your inbox. Enter it below to activate your account.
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
          label="Verification code"
          type="text"
          autoComplete="one-time-code"
          placeholder="123456"
          error={formState.errors.code?.message as string | undefined}
          register={register}
        />

        <button
          type="submit"
          disabled={isLoading || formState.isSubmitting}
          className="mt-1 h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Verifying...' : 'Verify email'}
        </button>
      </form>

      <div className="mt-5">
        <Link
          href={authRoutes.userLogin}
          className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#7BAE8A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79]"
        >
          Back to login
        </Link>
      </div>
    </div>
  );
}
