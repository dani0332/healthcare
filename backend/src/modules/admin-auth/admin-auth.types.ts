import { AdminPermission } from '../admin-access/admin-permissions';

export interface AdminTokenPayload {
  sub: string;
  sid: string;
  jti: string;
  typ: 'admin_access' | 'admin_refresh';
  /**
   * `credentialsUpdatedAt` at issue time. The strategy compares this against the database on
   * every request, so a password change, role change, or deactivation invalidates every
   * outstanding token immediately rather than at expiry — and does so without depending on
   * Redis being reachable.
   */
  ver: number;
  email: string;
  fullName: string;
}

export interface AdminChallengePayload {
  sub: string;
  purpose: 'admin_login_mfa' | 'admin_mfa_setup';
  tokenId: string;
  typ: 'admin_challenge';
}

export interface AdminSessionUser {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  /** Resolved from the database on every request — never read from the token. */
  permissions: AdminPermission[];
  roles: { id: string; slug: string; name: string }[];
  isSuperAdmin: boolean;
  credentialsUpdatedAt: Date;
  sessionId: string;
  tokenId: string;
}

export interface AdminTokenPair {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
  sessionId: string;
  accessTokenId: string;
  refreshTokenId: string;
}

export interface AdminAuthResponseUser {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  permissions: AdminPermission[];
  roles: { id: string; slug: string; name: string }[];
  isSuperAdmin: boolean;
  lastLoginAt: Date | null;
}

export interface AdminAuthResponsePayload {
  authenticated: boolean;
  admin: AdminAuthResponseUser | null;
  mfaChallengeRequired?: boolean;
  mfaEnrollmentRequired?: boolean;
  mustChangePassword?: boolean;
  message?: string;
  otpauthUrl?: string;
  mfaSecret?: string;
  backupCodes?: string[];
}

export interface AdminAuditContext {
  adminUserId: string | null;
  adminEmail: string | null;
  adminFullName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}
