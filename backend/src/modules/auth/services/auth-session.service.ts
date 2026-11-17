import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getEnvironment } from '../../../config/environment';
import { AuthChallengePayload, AuthTokenPair, AuthTokenPayload } from '../auth.types';
import { createTokenId } from '../auth.utils';
import { AuthTokenStoreService } from './auth-token-store.service';
import { UserEntity } from '../../users/entities/user.entity';

/**
 * The ceiling on a "Keep me signed in on this device" session.
 *
 * Thirty days, not for ever. Signing out, signing out everywhere, or changing the password
 * all end it sooner -- every refresh re-checks `credentialsUpdatedAt`.
 */
const REMEMBERED_REFRESH_EXPIRY = '30d';

@Injectable()
export class AuthSessionService {
  private readonly env = getEnvironment();

  constructor(
    private readonly jwtService: JwtService,
    private readonly tokenStore: AuthTokenStoreService,
  ) {}

  private parseDurationToMs(duration: string) {
    const trimmed = duration.trim().toLowerCase();
    if (trimmed.endsWith('ms')) return Number(trimmed.replace('ms', ''));
    if (trimmed.endsWith('s')) return Number(trimmed.replace('s', '')) * 1000;
    if (trimmed.endsWith('m')) return Number(trimmed.replace('m', '')) * 60 * 1000;
    if (trimmed.endsWith('h')) return Number(trimmed.replace('h', '')) * 60 * 60 * 1000;
    if (trimmed.endsWith('d')) return Number(trimmed.replace('d', '')) * 24 * 60 * 60 * 1000;
    return Number(trimmed);
  }

  private async signAccessToken(user: UserEntity, sessionId: string, tokenId: string) {
    const payload: AuthTokenPayload = {
      sub: user.id,
      sid: sessionId,
      jti: tokenId,
      typ: 'access',
      ver: user.credentialsUpdatedAt.getTime(),
      email: user.email,
      fullName: user.fullName,
      isAdmin: user.isAdmin,
      emailVerified: user.emailVerified,
      mfaEnabled: user.mfaEnabled,
      plan: user.plan,
    };

    const token = await this.jwtService.signAsync(payload, {
      expiresIn: this.env.jwtAccessExpiry as any,
    });

    const expiresAt = new Date(Date.now() + this.parseDurationToMs(this.env.jwtAccessExpiry));
    return { token, expiresAt };
  }

  /**
   * How long a session may live without being used again.
   *
   * "Keep me signed in on this device" buys a longer refresh window, nothing more: the
   * access token still expires on its usual schedule and every refresh still checks that
   * the credentials have not changed underneath it. Thirty days is the ceiling, so a tick
   * on a device somebody later stops using does not grant access for ever.
   */
  private refreshLifetime(rememberMe?: boolean) {
    return rememberMe ? REMEMBERED_REFRESH_EXPIRY : this.env.jwtRefreshExpiry;
  }

  private async signRefreshToken(user: UserEntity, sessionId: string, tokenId: string, rememberMe?: boolean) {
    const payload: AuthTokenPayload = {
      sub: user.id,
      sid: sessionId,
      jti: tokenId,
      typ: 'refresh',
      ver: user.credentialsUpdatedAt.getTime(),
      email: user.email,
      fullName: user.fullName,
      isAdmin: user.isAdmin,
      emailVerified: user.emailVerified,
      mfaEnabled: user.mfaEnabled,
      plan: user.plan,
    };

    const lifetime = this.refreshLifetime(rememberMe);
    const token = await this.jwtService.signAsync(payload, {
      expiresIn: lifetime as any,
    });

    const expiresAt = new Date(Date.now() + this.parseDurationToMs(lifetime));
    return { token, expiresAt };
  }

  async issueSession(user: UserEntity, options?: { rememberMe?: boolean }): Promise<AuthTokenPair> {
    const sessionId = createTokenId();
    const accessTokenId = createTokenId();
    const refreshTokenId = createTokenId();

    const [access, refresh] = await Promise.all([
      this.signAccessToken(user, sessionId, accessTokenId),
      this.signRefreshToken(user, sessionId, refreshTokenId, options?.rememberMe),
    ]);

    // The stored family has to outlive the refresh token, or a remembered session would be
    // rejected by the store while its own cookie was still valid.
    await this.tokenStore.storeFamily(
      {
        sessionId,
        userId: user.id,
        currentRefreshTokenId: refreshTokenId,
        currentAccessTokenId: accessTokenId,
        createdAt: new Date().toISOString(),
        rememberMe: Boolean(options?.rememberMe),
      },
      Math.floor(this.parseDurationToMs(this.refreshLifetime(options?.rememberMe)) / 1000),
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

  async rotateSession(user: UserEntity, sessionId: string, currentRefreshTokenId: string) {
    const storedFamily = await this.tokenStore.getFamily(sessionId);
    if (!storedFamily || storedFamily.userId !== user.id) {
      throw new UnauthorizedException('Session is no longer active.');
    }

    if (storedFamily.currentRefreshTokenId !== currentRefreshTokenId) {
      await this.tokenStore.revokeAllFamilies(user.id);
      throw new UnauthorizedException('Refresh token reuse detected.');
    }

    const accessTokenId = createTokenId();
    const refreshTokenId = createTokenId();

    const [access, refresh] = await Promise.all([
      this.signAccessToken(user, sessionId, accessTokenId),
      this.signRefreshToken(user, sessionId, refreshTokenId),
    ]);

    await this.tokenStore.updateFamily(
      {
        sessionId,
        userId: user.id,
        currentRefreshTokenId: refreshTokenId,
        currentAccessTokenId: accessTokenId,
        createdAt: storedFamily.createdAt,
      },
      Math.floor(this.parseDurationToMs(this.env.jwtRefreshExpiry) / 1000),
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

  async revokeSession(userId: string, sessionId: string, accessTokenId: string, accessExpiresAt: Date) {
    const ttlSeconds = Math.max(1, Math.ceil((accessExpiresAt.getTime() - Date.now()) / 1000));
    await Promise.all([
      this.tokenStore.blacklistAccessToken(accessTokenId, ttlSeconds),
      this.tokenStore.revokeFamily(userId, sessionId),
    ]);
  }

  async revokeAllUserSessions(userId: string) {
    await this.tokenStore.revokeAllFamilies(userId);
  }

  async isAccessTokenBlacklisted(tokenId: string) {
    return this.tokenStore.isAccessTokenBlacklisted(tokenId);
  }

  async verifyRefreshToken(token: string) {
    const payload = await this.jwtService.verifyAsync<AuthTokenPayload>(token);

    if (payload.typ !== 'refresh') {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    return payload;
  }

  async verifyAccessToken(token: string) {
    const payload = await this.jwtService.verifyAsync<AuthTokenPayload>(token);

    if (payload.typ !== 'access') {
      throw new UnauthorizedException('Invalid access token.');
    }

    if (await this.isAccessTokenBlacklisted(payload.jti)) {
      throw new UnauthorizedException('Access token has been revoked.');
    }

    return payload;
  }

  async issueChallengeToken(
    userId: string,
    purpose: AuthChallengePayload['purpose'],
    expiresIn = '15m',
    options?: { rememberMe?: boolean },
  ) {
    const tokenId = createTokenId();
    const payload: AuthChallengePayload = {
      sub: userId,
      purpose,
      tokenId,
      typ: 'challenge',
      rememberMe: options?.rememberMe,
    };

    const token = await this.jwtService.signAsync(payload, {
      expiresIn: expiresIn as any,
    });

    const expiresAt = new Date(Date.now() + this.parseDurationToMs(expiresIn));
    return { token, expiresAt };
  }

  async verifyChallengeToken(token: string, purpose: AuthChallengePayload['purpose']) {
    const payload = await this.jwtService.verifyAsync<AuthChallengePayload>(token);

    if (payload.typ !== 'challenge' || payload.purpose !== purpose) {
      throw new UnauthorizedException('Invalid authentication challenge.');
    }

    return payload;
  }
}
