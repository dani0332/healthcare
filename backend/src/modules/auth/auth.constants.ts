export const AUTH_ACCESS_COOKIE = 'kc_access';
export const AUTH_REFRESH_COOKIE = 'kc_refresh';
export const AUTH_MFA_COOKIE = 'kc_mfa';
export const AUTH_LOGIN_VERIFICATION_COOKIE = 'kc_login_verification';

export const AUTH_ACCESS_PURPOSE = 'access';
export const AUTH_REFRESH_PURPOSE = 'refresh';
export const AUTH_MFA_PURPOSE = 'mfa';

export const AUTH_SECURITY_TOKEN_PURPOSES = {
  emailVerification: 'email_verification',
  passwordReset: 'password_reset',
  mfaRecovery: 'mfa_recovery',
} as const;

export const AUTH_COOKIE_PATH = '/';

export const AUTH_LOGIN_PORTALS = {
  user: 'user',
  admin: 'admin',
} as const;

export type AuthLoginPortal = (typeof AUTH_LOGIN_PORTALS)[keyof typeof AUTH_LOGIN_PORTALS];

/**
 * How long a six-digit email code stays valid.
 *
 * Lives here rather than beside the code that issues it because the email that delivers the
 * code also states this number. Importing it from `auth.service` made `email.service` and
 * `auth.service` import each other, and Nest resolved `EmailService` to undefined. Two
 * literals instead would drift, and an email promising fifteen minutes for a code that dies
 * in five is worse than saying nothing.
 */
export const EMAIL_CODE_TTL_MINUTES = 15;
