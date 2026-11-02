import { z } from 'zod';
import { ApiError, readApiMessage } from './api-client';
import { DISPOSABLE_EMAIL_MESSAGE, isDisposableEmailDomain } from './disposable-email';
import type {
  ForgotPasswordFormValues,
  LoginFormValues,
  ResetPasswordFormValues,
  SignupFormValues,
  VerifyEmailFormValues,
  VerifyLoginMfaFormValues,
  VerifyLoginFormValues,
} from '@/types/auth';

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/;

const emailSchema = z.string().trim().email('Enter a valid email address.');

/**
 * Registration only. Sign-in deliberately keeps the plain schema: somebody who registered
 * before a domain was blocked still needs to be able to get in and change their address.
 */
const registrationEmailSchema = emailSchema.refine((value) => !isDisposableEmailDomain(value), {
  message: DISPOSABLE_EMAIL_MESSAGE,
});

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
  firstName: z
    .string()
    .trim()
    .min(1, 'Please enter your first name.')
    .max(50, 'First name must be 50 characters or fewer.'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Please enter your last name.')
    .max(50, 'Last name must be 50 characters or fewer.'),
  email: registrationEmailSchema,
  password: signupPasswordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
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
});

export const verifyLoginMfaSchema = z.object({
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
  VerifyLoginMfaFormValues,
  VerifyLoginFormValues,
};
