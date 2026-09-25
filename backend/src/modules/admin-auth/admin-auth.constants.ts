/**
 * Admin sessions are a separate cookie namespace from end-user sessions (`kc_*`). An admin
 * and an end user can hold live sessions in the same browser without either clobbering the
 * other, and clearing one never touches the other.
 */
export const ADMIN_ACCESS_COOKIE = 'wa_admin_access';
export const ADMIN_REFRESH_COOKIE = 'wa_admin_refresh';
export const ADMIN_MFA_COOKIE = 'wa_admin_mfa';

export const ADMIN_COOKIE_PATH = '/';

export const ADMIN_SESSION_COOKIE_NAMES = [ADMIN_ACCESS_COOKIE, ADMIN_REFRESH_COOKIE] as const;

/**
 * Distinct JWT audience. A token minted for the end-user API fails admin verification and
 * vice versa, even though both are signed with the same RS256 keypair — so a stolen or
 * mis-issued user token can never authenticate against an admin endpoint.
 */
export const ADMIN_JWT_AUDIENCE = 'welluna-admin';

export const ADMIN_PASSPORT_STRATEGY = 'admin-jwt';

/** Lockout policy for admin sign-in. Deliberately stricter than the end-user portal. */
export const ADMIN_MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const ADMIN_LOCKOUT_DURATION_MS = 15 * 60 * 1000;

/** Namespaces admin refresh families in the shared token store away from end-user families. */
export const adminTokenStoreSubject = (adminUserId: string) => `admin:${adminUserId}`;
