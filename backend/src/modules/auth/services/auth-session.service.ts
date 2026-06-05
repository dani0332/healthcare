import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getEnvironment } from '../../../config/environment';
import { AuthChallengePayload, AuthTokenPair, AuthTokenPayload } from '../auth.types';
import { createTokenId } from '../auth.utils';
import { AuthTokenStoreService } from './auth-token-store.service';
import { UserEntity } from '../../users/entities/user.entity';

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

  private async signRefreshToken(user: UserEntity, sessionId: string, tokenId: string) {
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

    const token = await this.jwtService.signAsync(payload, {
      expiresIn: this.env.jwtRefreshExpiry as any,
    });

    const expiresAt = new Date(Date.now() + this.parseDurationToMs(this.env.jwtRefreshExpiry));
    return { token, expiresAt };
  }

  async issueSession(user: UserEntity): Promise<AuthTokenPair> {
    const sessionId = createTokenId();
    const accessTokenId = createTokenId();
    const refreshTokenId = createTokenId();

    const [access, refresh] = await Promise.all([
      this.signAccessToken(user, sessionId, accessTokenId),
      this.signRefreshToken(user, sessionId, refreshTokenId),
    ]);

    await this.tokenStore.storeFamily(
      {
        sessionId,
        userId: user.id,
        currentRefreshTokenId: refreshTokenId,
        currentAccessTokenId: accessTokenId,
        createdAt: new Date().toISOString(),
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

  async issueChallengeToken(userId: string, purpose: AuthChallengePayload['purpose'], expiresIn = '15m') {
    const tokenId = createTokenId();
    const payload: AuthChallengePayload = {
      sub: userId,
      purpose,
      tokenId,
      typ: 'challenge',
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
