'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { forgotPasswordSchema, getAuthErrorMessage } from '@/lib/auth';
import { consumeFlashMessage, flashKeys, setFlashMessage } from '@/lib/flash';
import { useForgotPasswordMutation } from '@/store/api/authApi';
import { InputField } from './auth-fields';
import type { ForgotPasswordFormProps, ForgotPasswordFormValues } from '@/types/auth';

export function ForgotPasswordForm({ initialEmail = '', initialMessage }: ForgotPasswordFormProps) {
  const router = useRouter();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();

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
      router.replace('/login');
    } catch (error) {
      const message = getAuthErrorMessage(error);
      toast.error(message);
    }
  });

  return (
    <div className="w-full max-w-md">
      <Link href="/" className="mb-8 inline-block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em] lg:hidden" aria-label="KinCare home">
        <span className="font-semibold text-[#7BAE8A]">Kin</span>
        <span className="font-normal text-[#1A2E22]">Care</span>
      </Link>

      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
        Forgot password
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        Enter the email tied to your account and we&apos;ll send recovery steps securely.
      </p>

      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        <InputField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="fatima@example.com"
          error={formState.errors.email?.message as string | undefined}
          register={register}
        />

        <button
          type="submit"
          disabled={isLoading || formState.isSubmitting}
          className="mt-1 h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Sending...' : 'Send reset link'}
        </button>
      </form>

      <p className="mt-5 text-center text-sm leading-6 text-[#5C6D5F]">
        Remembered your password?{' '}
        <Link
          href="/login"
          className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
}
