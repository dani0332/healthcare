import { z } from 'zod';
import { ApiError, readApiMessage } from './api-client';
import type {
  ForgotPasswordFormValues,
  LoginFormValues,
  ResetPasswordFormValues,
  SignupFormValues,
  VerifyEmailFormValues,
  VerifyLoginFormValues,
} from '@/types/auth';

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/;

const emailSchema = z.string().trim().email('Enter a valid email address.');

const signupPasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password must be 128 characters or fewer.')
  .regex(passwordPattern, 'Password must include uppercase, lowercase, number, and symbol.');

const loginPasswordSchema = z.string().min(1, 'Password is required.').max(128, 'Password must be 128 characters or fewer.');

function optionalTrimmedString(value: unknown) {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Please enter your full name.')
    .max(100, 'Full name must be 100 characters or fewer.'),
  email: emailSchema,
  password: signupPasswordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
  totpCode: z.preprocess(
    optionalTrimmedString,
    z
      .string()
      .regex(/^\d{6,8}$/, 'Enter a 6-8 digit verification code.')
      .optional(),
  ),
  backupCode: z.preprocess(optionalTrimmedString, z.string().max(64, 'Backup code is too long.').optional()),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required.'),
  newPassword: signupPasswordSchema,
});

export const verifyEmailSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digit verification code.'),
});

export const verifyLoginSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digit verification code.'),
  totpCode: z.preprocess(
    optionalTrimmedString,
    z
      .string()
      .regex(/^\d{6,8}$/, 'Enter a 6-8 digit verification code.')
      .optional(),
  ),
  backupCode: z.preprocess(optionalTrimmedString, z.string().max(64, 'Backup code is too long.').optional()),
});

export function getAuthErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (typeof error === 'object' && error) {
    const record = error as {
      message?: unknown;
      data?: unknown;
      error?: unknown;
      response?: { data?: unknown };
    };

    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }

    const directMessage = readApiMessage(record.data) ?? readApiMessage(record.response?.data);
    if (directMessage) {
      return directMessage;
    }
  }

  if (typeof error === 'object' && error && 'response' in error) {
    const record = error as { response?: { data?: unknown } };
    const message = readApiMessage(record.response?.data);
    if (message) {
      return message;
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallback;
}

export type {
  ForgotPasswordFormValues,
  LoginFormValues,
  ResetPasswordFormValues,
  SignupFormValues,
  VerifyEmailFormValues,
  VerifyLoginFormValues,
};
