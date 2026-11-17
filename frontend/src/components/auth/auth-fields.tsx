'use client';

import clsx from 'clsx';
import { useMemo } from 'react';
import type { FieldValues, Path } from 'react-hook-form';
import type { FieldErrorProps } from '@/types/ui';
import type {
  EyeIconProps,
  FieldShellProps,
  InputFieldProps,
  MfaFieldsProps,
  PasswordFieldProps,
  PasswordStrength,
} from '@/types/auth';

export function EyeIcon({ open }: EyeIconProps) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6A3 3 0 0012 15a3 3 0 002.4-4.8" />
      <path d="M9.9 5.1A10.8 10.8 0 0112 5c6.5 0 10 7 10 7a17.5 17.5 0 01-3.1 4.1" />
      <path d="M6.5 6.5C4.5 8 3.1 10.4 2 12c0 0 3.5 7 10 7 1.7 0 3.1-.4 4.4-1.1" />
    </svg>
  );
}

export function getPasswordStrength(value: string): PasswordStrength {
  if (!value) {
    return {
      widthClass: 'w-0',
      color: 'bg-slate-200',
      label: 'Use at least 12 characters with mixed case, a number, and a symbol.',
    };
  }

  const lengthScore = value.length >= 12 ? 1 : value.length >= 8 ? 0.5 : 0;
  const complexityScore = [/[a-z]/.test(value), /[A-Z]/.test(value), /\d/.test(value), /[^A-Za-z\d]/.test(value)].filter(Boolean).length / 4;
  const score = Math.min(1, (lengthScore + complexityScore) / 2 + (value.length >= 16 ? 0.1 : 0));

  if (score < 0.35) {
    return {
      widthClass: 'w-[28%]',
      color: 'bg-rose-500',
      label: 'Password is still weak.',
    };
  }

  if (score < 0.7) {
    return {
      widthClass: 'w-[62%]',
      color: 'bg-amber-400',
      label: 'Getting closer. Add more variety.',
    };
  }

  return {
    widthClass: 'w-full',
    color: 'bg-emerald-500',
    label: 'Strong password.',
  };
}

export function FieldError({ message }: FieldErrorProps) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="mt-1 flex items-start gap-2 text-sm text-[#B5473A]">
      <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4.25a.75.75 0 0 1 .75.75v3.25a.75.75 0 0 1-1.5 0V7a.75.75 0 0 1 .75-.75ZM10 13a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" clipRule="evenodd" />
      </svg>
      <span>{message}</span>
    </p>
  );
}

export function FieldShell({ id, label, error, children, labelAction }: FieldShellProps) {
  return (
    <div className="space-y-1.5">
      {/* The action sits on the label's own row rather than under the field, so
          "Forgot password?" reads as belonging to Password. */}
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-semibold text-[#1A2E22]">
          {label}
        </label>
        {labelAction}
      </div>
      {children}
      <FieldError message={error} />
    </div>
  );
}

function inputClass(hasError?: boolean) {
  return clsx(
    'h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#1A2E22] outline-none transition',
    'placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15',
    hasError ? 'border-[#D98B7D] focus:border-[#C45C4A] focus:ring-[#C45C4A]/10' : 'border-[#D8E4DC]',
  );
}

export function InputField<TFieldValues extends FieldValues>({ id, label, type, autoComplete, placeholder, error, register, inputMode, autoFocus, readOnly, hint, suppressErrorMessage }: InputFieldProps<TFieldValues>) {
  return (
    <FieldShell id={id} label={label} error={suppressErrorMessage ? undefined : error}>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoFocus={autoFocus}
        placeholder={placeholder}
        autoComplete={autoComplete}
        readOnly={readOnly}
        aria-readonly={readOnly || undefined}
        aria-invalid={Boolean(error)}
        className={`${inputClass(Boolean(error))}${readOnly ? ' bg-[#F2F6F3] text-[#5C6D5F]' : ''}`}
        {...register(id)}
      />
      {hint ? <p className="mt-1.5 text-xs leading-5 text-[#5C6D5F]">{hint}</p> : null}
    </FieldShell>
  );
}

export function PasswordField<TFieldValues extends FieldValues>({
  name,
  label,
  error,
  register,
  showPassword,
  onTogglePassword,
  strength,
  labelAction,
  autoComplete = 'current-password',
}: PasswordFieldProps<TFieldValues> & {
  autoComplete?: string;
}) {
  return (
    <FieldShell id={name} label={label} error={error} labelAction={labelAction}>
      <div className="relative">
        <input
          id={name}
          type={showPassword ? 'text' : 'password'}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          className={clsx(inputClass(Boolean(error)), 'pr-12')}
          {...register(name)}
        />
        <button
          type="button"
          onClick={onTogglePassword}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
        >
          <EyeIcon open={showPassword} />
        </button>
      </div>

      {strength ? (
        <div className="space-y-1.5 pt-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div className={clsx('h-full rounded-full transition-all duration-200', strength.color, strength.widthClass)} />
          </div>
          <p className="text-xs text-slate-500">{strength.label}</p>
        </div>
      ) : null}
    </FieldShell>
  );
}

export function MfaFields<TFieldValues extends FieldValues>({ register, errors }: MfaFieldsProps<TFieldValues>) {
  return (
    <div className="rounded-2xl border border-[#DDE7E1] bg-[#fcfbf8] p-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[#1A2E22]">Multi-factor authentication</p>
        <p className="text-sm leading-6 text-[#5C6D5F]">
          Enter the 6 to 8 digit code or your backup code to complete sign in.
        </p>
      </div>
      <div className="mt-4 space-y-4">
        <InputField<TFieldValues>
          id={'totpCode' as Path<TFieldValues>}
          label="Verification code"
          type="text"
          autoComplete="one-time-code"
          placeholder="123456"
          error={errors.totpCode?.message as string | undefined}
          register={register}
        />
        <InputField<TFieldValues>
          id={'backupCode' as Path<TFieldValues>}
          label="Backup code"
          type="text"
          placeholder="Enter backup code"
          error={errors.backupCode?.message as string | undefined}
          register={register}
        />
      </div>
    </div>
  );
}

export function usePasswordStrength(value: string) {
  return useMemo(() => getPasswordStrength(value), [value]);
}
