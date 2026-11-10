import { randomUUID } from 'crypto';
import { Response } from 'express';
import { AUTH_ACCESS_COOKIE, AUTH_COOKIE_PATH, AUTH_REFRESH_COOKIE } from './auth.constants';
import { AuthResponseUser, AuthTokenPair, SessionCookieOptions } from './auth.types';
import { UserEntity } from '../users/entities/user.entity';

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function createTokenId() {
  return randomUUID();
}

export function buildSessionCookieOptions(config: {
  secure: boolean;
  sameSite: 'strict' | 'lax' | 'none';
  domain?: string;
}): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: config.secure,
    sameSite: config.sameSite,
    path: AUTH_COOKIE_PATH,
    domain: config.domain || undefined,
  };
}

/**
 * How long a cookie should live, from the moment its token expires.
 *
 * Falls back rather than throwing. A missing expiry is a programming error, but answering
 * it with a 500 on the sign-in path turns a cookie that would have lasted slightly the
 * wrong time into an account nobody can get into.
 */
function cookieMaxAge(expiresAt: Date | undefined, fallbackMs: number) {
  const remaining = expiresAt ? expiresAt.getTime() - Date.now() : Number.NaN;
  return Number.isFinite(remaining) && remaining > 0 ? remaining : fallbackMs;
}

export function setAuthCookies(response: Response, pair: AuthTokenPair, cookieOptions: SessionCookieOptions) {
  response.cookie(AUTH_ACCESS_COOKIE, pair.accessToken, {
    ...cookieOptions,
    maxAge: cookieMaxAge(pair.accessExpiresAt, 15 * 60 * 1000),
  });

  // Follows the refresh token's own expiry, which is 30 days for a session started with
  // "Keep me signed in on this device" and the configured default otherwise. This was a
  // hardcoded seven days, so a remembered session lost its cookie three weeks early.
  response.cookie(AUTH_REFRESH_COOKIE, pair.refreshToken, {
    ...cookieOptions,
    maxAge: cookieMaxAge(pair.refreshExpiresAt, 7 * 24 * 60 * 60 * 1000),
  });
}

export function clearAuthCookies(response: Response, cookieOptions: SessionCookieOptions) {
  response.clearCookie(AUTH_ACCESS_COOKIE, cookieOptions);
  response.clearCookie(AUTH_REFRESH_COOKIE, cookieOptions);
}

export function mapUserToAuthResponse(user: UserEntity): AuthResponseUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    emailVerified: user.emailVerified,
    mfaEnabled: user.mfaEnabled,
    isAdmin: user.isAdmin,
    plan: user.plan,
    preferences: user.preferences ?? null,
    guideProgress: user.guideProgress ?? null,
    credentialsUpdatedAt: user.credentialsUpdatedAt,
  };
}
