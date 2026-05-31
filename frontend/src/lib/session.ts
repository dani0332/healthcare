export const AUTH_ACCESS_COOKIE = 'kc_access';
export const AUTH_REFRESH_COOKIE = 'kc_refresh';
export const AUTH_MFA_COOKIE = 'kc_mfa';

export const AUTH_COOKIE_NAMES = [AUTH_ACCESS_COOKIE, AUTH_REFRESH_COOKIE, AUTH_MFA_COOKIE] as const;
export const AUTH_SESSION_COOKIE_NAMES = [AUTH_ACCESS_COOKIE, AUTH_REFRESH_COOKIE] as const;

export function hasAuthCookie(cookieSource: { get(name: string): { value?: string } | undefined }) {
  return AUTH_SESSION_COOKIE_NAMES.some((name) => Boolean(cookieSource.get(name)?.value));
}
