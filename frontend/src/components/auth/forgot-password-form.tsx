'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { forgotPasswordSchema, getAuthErrorMessage } from '@/lib/auth';
import { consumeFlashMessage, flashKeys, setFlashMessage } from '@/lib/flash';
import { authRoutes } from '@/lib/routes';
import { useForgotPasswordMutation } from '@/store/api/authApi';
import { InputField } from './auth-fields';
import { BrandLogo } from '@/components/layout/brand-logo';
import type { ForgotPasswordFormProps, ForgotPasswordFormValues } from '@/types/auth';

export function ForgotPasswordForm({ initialEmail = '', initialMessage, portal = 'user' }: ForgotPasswordFormProps) {
  const router = useRouter();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();
  const loginHref = portal === 'admin' ? authRoutes.adminLogin : authRoutes.userLogin;

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      email: initialEmail,
    },
  });

  const { register, handleSubmit, formState } = form;

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.forgotPassword);
    if (nextMessage) {
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const response = await forgotPassword(values).unwrap();
      const message = response.message ?? 'If an account exists, we have sent password reset instructions.';
      toast.success(message);
      setFlashMessage(flashKeys.login, message);
      router.replace(loginHref);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      toast.error(message);
    }
  });

  return (
    <div className="w-full max-w-[672px]">
      <BrandLogo className="mb-8 lg:hidden" ariaLabel="Welluna home" priority />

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
          placeholder="you@example.com"
          error={formState.errors.email?.message as string | undefined}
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
