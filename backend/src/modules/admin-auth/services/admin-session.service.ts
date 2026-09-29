import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { SignOptions } from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { getEnvironment } from '../../../config/environment';
import { AuthTokenStoreService } from '../../auth/services/auth-token-store.service';
import { AdminUserEntity } from '../../admin-access/entities/admin-user.entity';
import { ADMIN_JWT_AUDIENCE, adminTokenStoreSubject } from '../admin-auth.constants';
import { AdminChallengePayload, AdminTokenPair, AdminTokenPayload } from '../admin-auth.types';

/**
 * jsonwebtoken types `expiresIn` as a branded template-literal union, which a plain
 * `string` from the environment does not satisfy. Narrowing here keeps the cast in one
 * place instead of sprinkling `as any` across every sign call.
 */
type JwtDuration = SignOptions['expiresIn'];

function toJwtDuration(value: string): JwtDuration {
  return value as JwtDuration;
}

function parseDurationToMs(duration: string) {
  const trimmed = duration.trim().toLowerCase();
  if (trimmed.endsWith('ms')) return Number(trimmed.replace('ms', ''));
  if (trimmed.endsWith('s')) return Number(trimmed.replace('s', '')) * 1000;
  if (trimmed.endsWith('m')) return Number(trimmed.replace('m', '')) * 60 * 1000;
  if (trimmed.endsWith('h')) return Number(trimmed.replace('h', '')) * 60 * 60 * 1000;
  if (trimmed.endsWith('d')) return Number(trimmed.replace('d', '')) * 24 * 60 * 60 * 1000;
  return Number(trimmed);
}

/**
 * Issues and rotates admin sessions.
 *
 * Mirrors `AuthSessionService` for end users — same refresh-family rotation with reuse
 * detection — but signs with `ADMIN_JWT_AUDIENCE` so the two token populations cannot be
 * used interchangeably, and namespaces its refresh families in the shared token store.
 *
 * ## The store can fail open; the session model does not depend on it
 *
 * `AuthTokenStoreService` falls back to per-instance memory when Redis is unreachable,
 * which would weaken reuse detection and cross-instance revocation. Admin revocation
 * therefore does not rely on it: `AdminAuthService` bumps `credentialsUpdatedAt` on the row,
 * and `AdminJwtStrategy` re-checks that value against the database on every request. Redis
 * makes revocation cheaper, not correct.
 */
@Injectable()
export class AdminSessionService {
  private readonly env = getEnvironment();

  constructor(
    private readonly jwtService: JwtService,
    private readonly tokenStore: AuthTokenStoreService,
  ) {}

  private async sign(
    admin: AdminUserEntity,
    sessionId: string,
    tokenId: string,
    typ: AdminTokenPayload['typ'],
    expiresIn: string,
  ) {
    const payload: AdminTokenPayload = {
      sub: admin.id,
      sid: sessionId,
      jti: tokenId,
      typ,
      ver: admin.credentialsUpdatedAt.getTime(),
      email: admin.email,
      fullName: admin.fullName,
    };

    const token = await this.jwtService.signAsync(payload, {
      expiresIn: toJwtDuration(expiresIn),
      audience: ADMIN_JWT_AUDIENCE,
    });

    return { token, expiresAt: new Date(Date.now() + parseDurationToMs(expiresIn)) };
  }

  private async issuePair(admin: AdminUserEntity, sessionId: string, createdAt: string): Promise<AdminTokenPair> {
    const accessTokenId = randomUUID();
    const refreshTokenId = randomUUID();

    const [access, refresh] = await Promise.all([
      this.sign(admin, sessionId, accessTokenId, 'admin_access', this.env.adminJwtAccessExpiry),
      this.sign(admin, sessionId, refreshTokenId, 'admin_refresh', this.env.adminJwtRefreshExpiry),
    ]);

    await this.tokenStore.storeFamily(
      {
        sessionId,
        userId: adminTokenStoreSubject(admin.id),
        currentRefreshTokenId: refreshTokenId,
        currentAccessTokenId: accessTokenId,
        createdAt,
      },
      Math.floor(parseDurationToMs(this.env.adminJwtRefreshExpiry) / 1000),
    );

    return {
      accessToken: access.token,
      refreshToken: refresh.token,
      accessExpiresAt: access.expiresAt,
      refreshExpiresAt: refresh.expiresAt,
      sessionId,
      accessTokenId,
      refreshTokenId,
    };
  }

  async issueSession(admin: AdminUserEntity) {
    return this.issuePair(admin, randomUUID(), new Date().toISOString());
  }

  async rotateSession(admin: AdminUserEntity, sessionId: string, presentedRefreshTokenId: string) {
    const family = await this.tokenStore.getFamily(sessionId);

    if (!family || family.userId !== adminTokenStoreSubject(admin.id)) {
      throw new UnauthorizedException('Session is no longer active.');
    }

    if (family.currentRefreshTokenId !== presentedRefreshTokenId) {
      // A superseded refresh token was replayed. Assume theft and drop every session for
      // this admin, not just this one.
      await this.revokeAllSessions(admin.id);
      throw new UnauthorizedException('Refresh token reuse detected.');
    }

    return this.issuePair(admin, sessionId, family.createdAt);
  }

  async revokeSession(adminUserId: string, sessionId: string, accessTokenId: string, accessExpiresAt: Date) {
    const ttlSeconds = Math.max(1, Math.ceil((accessExpiresAt.getTime() - Date.now()) / 1000));
    await Promise.all([
      this.tokenStore.blacklistAccessToken(accessTokenId, ttlSeconds),
      this.tokenStore.revokeFamily(adminTokenStoreSubject(adminUserId), sessionId),
    ]);
  }

  async revokeAllSessions(adminUserId: string) {
    await this.tokenStore.revokeAllFamilies(adminTokenStoreSubject(adminUserId));
  }

  async isAccessTokenBlacklisted(tokenId: string) {
    return this.tokenStore.isAccessTokenBlacklisted(tokenId);
  }

  async verifyRefreshToken(token: string) {
    const payload = await this.jwtService.verifyAsync<AdminTokenPayload>(token, {
      audience: ADMIN_JWT_AUDIENCE,
    });

    if (payload.typ !== 'admin_refresh') {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    return payload;
  }

  async issueChallengeToken(adminUserId: string, purpose: AdminChallengePayload['purpose'], expiresIn = '10m') {
    const payload: AdminChallengePayload = {
      sub: adminUserId,
      purpose,
      tokenId: randomUUID(),
      typ: 'admin_challenge',
    };

    const token = await this.jwtService.signAsync(payload, {
      expiresIn: toJwtDuration(expiresIn),
      audience: ADMIN_JWT_AUDIENCE,
    });

    return { token, expiresAt: new Date(Date.now() + parseDurationToMs(expiresIn)) };
  }

  async verifyChallengeToken(token: string, purpose: AdminChallengePayload['purpose']) {
    const payload = await this.jwtService.verifyAsync<AdminChallengePayload>(token, {
      audience: ADMIN_JWT_AUDIENCE,
    });

    if (payload.typ !== 'admin_challenge' || payload.purpose !== purpose) {
      throw new UnauthorizedException('Invalid authentication challenge.');
    }

    return payload;
  }

  accessTokenTtlMs() {
    return parseDurationToMs(this.env.adminJwtAccessExpiry);
  }
}
