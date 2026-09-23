export const AUTH_ACCESS_COOKIE = 'kc_access';
export const AUTH_REFRESH_COOKIE = 'kc_refresh';
export const AUTH_MFA_COOKIE = 'kc_mfa';

export const AUTH_COOKIE_NAMES = [AUTH_ACCESS_COOKIE, AUTH_REFRESH_COOKIE, AUTH_MFA_COOKIE] as const;
export const AUTH_SESSION_COOKIE_NAMES = [AUTH_ACCESS_COOKIE, AUTH_REFRESH_COOKIE] as const;

export function hasAuthCookie(cookieSource: { get(name: string): { value?: string } | undefined }) {
  return AUTH_SESSION_COOKIE_NAMES.some((name) => Boolean(cookieSource.get(name)?.value));
}

export const ADMIN_ACCESS_COOKIE = 'wa_admin_access';
export const ADMIN_REFRESH_COOKIE = 'wa_admin_refresh';

export const ADMIN_SESSION_COOKIE_NAMES = [ADMIN_ACCESS_COOKIE, ADMIN_REFRESH_COOKIE] as const;

/**
 * Admin sessions use their own cookie namespace, so an end-user session never satisfies an
 * admin route guard (and vice versa).
 */
export function hasAdminAuthCookie(cookieSource: { get(name: string): { value?: string } | undefined }) {
  return ADMIN_SESSION_COOKIE_NAMES.some((name) => Boolean(cookieSource.get(name)?.value));
}
