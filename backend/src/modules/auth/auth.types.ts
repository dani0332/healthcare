import { UserPlan, UserMode } from '../users/entities/user.enums';
import { UserGuideProgressEntity } from '../users/entities/user-guide-progress.entity';
import { UserPreferencesEntity } from '../users/entities/user-preferences.entity';

export interface AuthTokenPayload {
  sub: string;
  sid: string;
  jti: string;
  typ: 'access' | 'refresh';
  ver: number;
  email: string;
  fullName: string | null;
  isAdmin: boolean;
  emailVerified: boolean;
  mfaEnabled: boolean;
  plan: UserPlan;
}

export interface AuthSessionUser {
  id: string;
  email: string;
  fullName: string | null;
  isAdmin: boolean;
  emailVerified: boolean;
  mfaEnabled: boolean;
  plan: UserPlan;
  credentialsUpdatedAt: Date;
  sessionId: string;
  tokenId: string;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
  sessionId: string;
  accessTokenId: string;
  refreshTokenId: string;
}

export interface AuthResponseUser {
  id: string;
  email: string;
  fullName: string | null;
  emailVerified: boolean;
  mfaEnabled: boolean;
  isAdmin: boolean;
  plan: UserPlan;
  preferences: UserPreferencesEntity | null;
  guideProgress: UserGuideProgressEntity | null;
  credentialsUpdatedAt: Date;
}

export interface AuthResponsePayload {
  authenticated: boolean;
  user: AuthResponseUser | null;
  tokens?: Pick<AuthTokenPair, 'accessToken' | 'refreshToken'>;
  loginChallengeRequired?: boolean;
  mfaChallengeRequired?: boolean;
  mfaRequired?: boolean;
  pendingVerification?: boolean;
  message?: string;
  debugToken?: string;
  debugLink?: string;
  otpauthUrl?: string;
  backupCodes?: string[];
  mfaSecret?: string;
}

export interface SessionCookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'strict' | 'lax' | 'none';
  path: string;
  domain?: string;
}

export interface RefreshFamilyRecord {
  sessionId: string;
  userId: string;
  currentRefreshTokenId: string;
  currentAccessTokenId: string;
  createdAt: string;
}

export interface AuthChallengePayload {
  sub: string;
  purpose: 'email_verification' | 'login_verification' | 'password_reset' | 'mfa_setup' | 'login_mfa';
  tokenId: string;
  typ: 'challenge';
}
