import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { getEnvironment } from '../../../config/environment';
import { UsersService } from '../../users/users.service';
import { AuthSessionUser, AuthTokenPayload } from '../auth.types';
import { AuthTokenStoreService } from '../services/auth-token-store.service';

function fromCookieOrBearer(req: Request) {
  const cookieToken = req.cookies?.kc_access as string | undefined;
  if (cookieToken) {
    return cookieToken;
  }

  const headerToken = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  return headerToken ?? null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly usersService: UsersService,
    private readonly tokenStore: AuthTokenStoreService,
  ) {
    const env = getEnvironment();
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromCookieOrBearer]),
      ignoreExpiration: false,
      secretOrKey: env.jwtPublicKey,
      algorithms: ['RS256'],
    });
  }

  async validate(payload: AuthTokenPayload): Promise<AuthSessionUser> {
    if (payload.typ !== 'access') {
      throw new UnauthorizedException('Invalid access token.');
    }

    if (await this.tokenStore.isAccessTokenBlacklisted(payload.jti)) {
      throw new UnauthorizedException('Access token has been revoked.');
    }

    const user = await this.usersService.findById(payload.sub, { includeSensitive: true });
    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    if (user.deletedAt) {
      throw new UnauthorizedException('Account is disabled.');
    }

    if (user.credentialsUpdatedAt.getTime() > payload.ver) {
      throw new UnauthorizedException('Session has been invalidated.');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isAdmin: user.isAdmin,
      emailVerified: user.emailVerified,
      mfaEnabled: user.mfaEnabled,
      plan: user.plan,
      credentialsUpdatedAt: user.credentialsUpdatedAt,
      sessionId: payload.sid,
      tokenId: payload.jti,
    };
  }
}
