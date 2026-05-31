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

export function setAuthCookies(response: Response, pair: AuthTokenPair, cookieOptions: SessionCookieOptions) {
  response.cookie(AUTH_ACCESS_COOKIE, pair.accessToken, {
    ...cookieOptions,
    maxAge: pair.accessExpiresAt.getTime() - Date.now(),
  });

  response.cookie(AUTH_REFRESH_COOKIE, pair.refreshToken, {
    ...cookieOptions,
    maxAge: pair.refreshExpiresAt.getTime() - Date.now(),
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
