'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { resetPasswordSchema, getAuthErrorMessage } from '@/lib/auth';
import { consumeFlashMessage, flashKeys, setFlashMessage } from '@/lib/flash';
import { useResetPasswordMutation } from '@/store/api/authApi';
import { PasswordField } from './auth-fields';
import type { ResetPasswordFormProps, ResetPasswordFormValues } from '@/types/auth';

export function ResetPasswordForm({ token, initialMessage }: ResetPasswordFormProps) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [resetPassword, { isLoading }] = useResetPasswordMutation();

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      token: token ?? '',
      newPassword: '',
    },
  });

  const { register, handleSubmit, formState } = form;

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.resetPassword);
    if (nextMessage) {
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  useEffect(() => {
    if (token) {
      form.setValue('token', token, { shouldValidate: true });
    }
  }, [form, token]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const response = await resetPassword(values).unwrap();
      const message = response.message ?? 'Password updated successfully. Please sign in again.';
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
        Reset password
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        Choose a new password to secure your account.
      </p>

      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        <input type="hidden" {...register('token')} />

        <PasswordField
          name="newPassword"
          label="New password"
          error={formState.errors.newPassword?.message as string | undefined}
          register={register}
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword((value) => !value)}
          strength={undefined}
          autoComplete="new-password"
        />

        <button
          type="submit"
          disabled={isLoading || formState.isSubmitting || !token}
          className="mt-1 h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79] disabled:cursor-wait disabled:opacity-75"
        >
          {isLoading || formState.isSubmitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </div>
  );
}
