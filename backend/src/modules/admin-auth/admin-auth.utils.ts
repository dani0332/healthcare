import { Response } from 'express';
import { getEnvironment } from '../../config/environment';
import { SessionCookieOptions } from '../auth/auth.types';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_COOKIE_PATH,
  ADMIN_MFA_COOKIE,
  ADMIN_REFRESH_COOKIE,
} from './admin-auth.constants';
import { AdminTokenPair } from './admin-auth.types';

export function buildAdminCookieOptions(): SessionCookieOptions {
  const env = getEnvironment();

  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: (env.cookieSameSite as 'strict' | 'lax' | 'none') ?? 'strict',
    path: ADMIN_COOKIE_PATH,
    domain: env.jwtCookieDomain || undefined,
  };
}

export function setAdminAuthCookies(response: Response, pair: AdminTokenPair, options: SessionCookieOptions) {
  response.cookie(ADMIN_ACCESS_COOKIE, pair.accessToken, {
    ...options,
    maxAge: pair.accessExpiresAt.getTime() - Date.now(),
  });

  response.cookie(ADMIN_REFRESH_COOKIE, pair.refreshToken, {
    ...options,
    maxAge: pair.refreshExpiresAt.getTime() - Date.now(),
  });
}

export function clearAdminAuthCookies(response: Response, options: SessionCookieOptions) {
  response.clearCookie(ADMIN_ACCESS_COOKIE, options);
  response.clearCookie(ADMIN_REFRESH_COOKIE, options);
  response.clearCookie(ADMIN_MFA_COOKIE, options);
}

export function setAdminChallengeCookie(response: Response, token: string, expiresAt: Date, options: SessionCookieOptions) {
  response.cookie(ADMIN_MFA_COOKIE, token, {
    ...options,
    maxAge: expiresAt.getTime() - Date.now(),
  });
}
