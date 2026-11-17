'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { forgotPasswordSchema, getAuthErrorMessage } from '@/lib/auth';
import { consumeFlashMessage, flashKeys } from '@/lib/flash';
import { authRoutes } from '@/lib/routes';
import { useForgotPasswordMutation } from '@/store/api/authApi';
import { InputField } from './auth-fields';
import { BrandLogo } from '@/components/layout/brand-logo';
import type { ForgotPasswordFormProps, ForgotPasswordFormValues } from '@/types/auth';

const TOO_MANY_REQUESTS_MESSAGE = 'Too many requests. Please wait a few minutes and try again.';
const NETWORK_ERROR_MESSAGE = "We couldn't send your reset link right now. Please try again in a moment.";

function getForgotPasswordErrorMessage(error: unknown) {
  const status =
    typeof error === 'object' && error && 'status' in error
      ? (error as { status?: unknown }).status
      : undefined;

  if (status === 429) {
    return TOO_MANY_REQUESTS_MESSAGE;
  }

  if (
    status === undefined ||
    status === 0 ||
    status === 'FETCH_ERROR' ||
    status === 'TIMEOUT_ERROR' ||
    (typeof status === 'number' && status >= 500)
  ) {
    return NETWORK_ERROR_MESSAGE;
  }

  return getAuthErrorMessage(error, NETWORK_ERROR_MESSAGE);
}

export function ForgotPasswordForm({ initialEmail = '', initialMessage, portal = 'user' }: ForgotPasswordFormProps) {
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [resendAvailableIn, setResendAvailableIn] = useState(0);
  const [requestError, setRequestError] = useState<string | undefined>();
  const loginHref = portal === 'admin' ? authRoutes.adminLogin : authRoutes.userLogin;

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      email: initialEmail,
    },
  });

  const { register, handleSubmit, formState, watch } = form;
  const emailError = requestError ?? (formState.errors.email?.message as string | undefined);
  const emailValue = watch('email');

  useEffect(() => {
    setRequestError(undefined);
  }, [emailValue]);

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.forgotPassword);
    if (nextMessage) {
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  useEffect(() => {
    if (resendAvailableIn <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setResendAvailableIn((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendAvailableIn]);

  async function sendResetLink(email: string) {
    const response = await forgotPassword({ email }).unwrap();
    setRequestError(undefined);
    setSentEmail(email);
    setResendAvailableIn(30);
    toast.success(response.message ?? 'If an account exists, we have sent password reset instructions.');
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await sendResetLink(values.email.trim());
    } catch (error) {
      const message = getForgotPasswordErrorMessage(error);
      setRequestError(message);
    }
  });

  async function handleResend() {
    if (!sentEmail || resendAvailableIn > 0 || isLoading) {
      return;
    }

    try {
      await sendResetLink(sentEmail);
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    }
  }

  return (
    <div className="w-full max-w-[672px]">
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

      {sentEmail ? (
        <section aria-live="polite" aria-labelledby="reset-email-sent-title">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF5ED] text-[#108135]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 8 6 8-6" />
            </svg>
          </div>

          <h2 id="reset-email-sent-title" className="mt-7 text-[36px] font-semibold leading-[1.08] tracking-[-0.72px] text-[#1E2E28]">
            Check your email
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-6 text-[#5C6D5F]">
            If there&apos;s a Welluna account for{' '}
            <strong className="font-semibold text-[#1E2E28]">{sentEmail}</strong>, we&apos;ve sent a link to reset your password. It can take a few minutes to arrive.
          </p>
          <p className="mt-5 text-[13px] leading-5 text-[#5C6D5F]">
            Didn&apos;t get it? Check your spam folder, or{' '}
            <button
              type="button"
              onClick={handleResend}
              disabled={isLoading || resendAvailableIn > 0}
              className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4 transition-colors hover:text-[#108135] disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
            >
              {isLoading ? 'sending again...' : resendAvailableIn > 0 ? `send it again in ${resendAvailableIn}s` : 'send it again'}
            </button>
          </p>
        </section>
      ) : (
        <>
          <h2 className="text-[36px] font-semibold tracking-[-0.72px] text-[#1E2E28]">
            Reset your password
          </h2>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            We&apos;ll email you a link to choose a new one.
          </p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
            <InputField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              error={emailError}
              register={register}
            />

            <button
              type="submit"
              disabled={isLoading || formState.isSubmitting}
              className="mt-1 h-12 w-full rounded-[8px] bg-[#108135] px-4 text-[16px] font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75"
            >
              {isLoading || formState.isSubmitting ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        </>
      )}

      <p className="mt-5 text-center text-sm leading-6 text-[#5C6D5F]">
        Remembered it?{' '}
        <Link
          href={loginHref}
          className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4"
        >
          Back to sign in
        </Link>
      </p>

      <p className="mt-4 text-center text-sm leading-6 text-[#5C6D5F]">
        Need help?{' '}
        <Link
          href="/contact"
          className="font-semibold text-[#315C42] underline decoration-[#315C42]/40 decoration-2 underline-offset-4"
        >
          Contact us
        </Link>
      </p>
    </div>
  );
}
