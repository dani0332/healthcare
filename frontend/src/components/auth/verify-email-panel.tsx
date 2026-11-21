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
import { useResendVerificationMutation, useVerifyEmailMutation } from '@/store/api/authApi';
import { BrandLogo } from '@/components/layout/brand-logo';
import type { VerifyEmailFormValues, VerifyEmailPanelProps } from '@/types/auth';
import { InputField } from './auth-fields';
import { navigateAfterAuth } from '@/lib/auth-landing';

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
  const [resendVerification, resendState] = useResendVerificationMutation();
  // Asked for here because there is no session yet: the code is matched by its own hash, so
  // nothing on this screen knows whose account it belongs to.
  const [resendEmail, setResendEmail] = useState('');
  const [resendOpen, setResendOpen] = useState(false);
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
        navigateAfterAuth(redirectPath, (path) => router.replace(path));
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

  const handleResend = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = resendEmail.trim();
    if (!email) return;

    try {
      const response = await resendVerification({ email }).unwrap();
      // Intentionally the same whether or not the address is registered — the endpoint does
      // not reveal which, and neither should this.
      const text = response.message ?? 'If that account still needs verifying, a new code has been sent.';
      setMessage(text);
      setStatus('idle');
      setResendOpen(false);
      toast.success(text);
    } catch (error) {
      toast.error(getAuthErrorMessage(error));
    }
  };

  return (
    <div className="w-full max-w-[672px]">
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

      <h2 className="text-[36px] font-semibold tracking-[-0.72px] text-[#1E2E28]">
        Verify email
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        We sent a 6-digit verification code to your inbox. Enter it below to activate your account.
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
          className="mt-1 h-12 w-full rounded-[8px] bg-[#108135] px-4 text-[16px] font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Verifying...' : 'Verify email'}
        </button>
      </form>

      {/* Registration sent a code and this screen offered no way to get another, so an
          expired code or an email that never arrived left people stranded here. */}
      <div className="mt-6 rounded-xl border border-[#E6EDEB] bg-[#F6FAF7] px-4 py-4">
        {resendOpen ? (
          <form onSubmit={handleResend} className="space-y-3">
            <label htmlFor="resend-email" className="block text-sm font-medium text-[#1E2E28]">
              Email address on the account
            </label>
            <input
              id="resend-email"
              type="email"
              required
              autoComplete="email"
              value={resendEmail}
              onChange={(event) => setResendEmail(event.target.value)}
              placeholder="you@example.com"
              className="h-12 w-full rounded-[8px] border border-[#E6EDEB] bg-white px-4 text-sm text-[#1E2E28] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={resendState.isLoading}
                className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#108135] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75"
              >
                {resendState.isLoading ? 'Sending...' : 'Send a new code'}
              </button>
              <button
                type="button"
                onClick={() => setResendOpen(false)}
                className="inline-flex h-11 items-center justify-center rounded-[8px] border border-[#E6EDEB] bg-white px-5 text-sm font-semibold text-[#1E2E28] transition-colors hover:bg-[#F4F8F5]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <p className="text-sm leading-6 text-[#5C6D5F]">
            Code expired or never arrived?{' '}
            <button
              type="button"
              onClick={() => setResendOpen(true)}
              className="font-semibold text-[#108135] underline-offset-2 hover:underline"
            >
              Send a new one
            </button>
          </p>
        )}
      </div>

      <div className="mt-5">
        <Link
          href={authRoutes.userLogin}
          className="inline-flex h-12 w-full items-center justify-center rounded-[8px] border border-[#E6EDEB] bg-white px-5 py-2 text-[16px] font-medium text-[#1E2E28] transition-colors hover:bg-[#F4F8F5]"
        >
          Back to login
        </Link>
      </div>
    </div>
  );
}
