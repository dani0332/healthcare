import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { getEnvironment } from '../../../config/environment';
import { AdminRbacService } from '../../admin-access/admin-rbac.service';
import { AuthTokenStoreService } from '../../auth/services/auth-token-store.service';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_JWT_AUDIENCE,
  ADMIN_PASSPORT_STRATEGY,
} from '../admin-auth.constants';
import { AdminSessionUser, AdminTokenPayload } from '../admin-auth.types';

function fromAdminCookieOrBearer(request: Request) {
  const cookieToken = request.cookies?.[ADMIN_ACCESS_COOKIE] as string | undefined;
  if (cookieToken) {
    return cookieToken;
  }

  return ExtractJwt.fromAuthHeaderAsBearerToken()(request) ?? null;
}

/**
 * Authenticates admin console requests.
 *
 * Every check below runs against the database on every request rather than trusting the
 * token, because an admin token outliving a revoked role is the failure this whole module
 * exists to prevent.
 */
@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, ADMIN_PASSPORT_STRATEGY) {
  constructor(
    private readonly rbacService: AdminRbacService,
    private readonly tokenStore: AuthTokenStoreService,
  ) {
    const env = getEnvironment();
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromAdminCookieOrBearer]),
      ignoreExpiration: false,
      secretOrKey: env.jwtPublicKey,
      algorithms: ['RS256'],
      audience: ADMIN_JWT_AUDIENCE,
    });
  }

  async validate(payload: AdminTokenPayload): Promise<AdminSessionUser> {
    if (payload.typ !== 'admin_access') {
      throw new UnauthorizedException('Invalid admin access token.');
    }

    if (await this.tokenStore.isAccessTokenBlacklisted(payload.jti)) {
      throw new UnauthorizedException('Admin session has been revoked.');
    }

    const access = await this.rbacService.resolveAccess(payload.sub);
    if (!access) {
      throw new UnauthorizedException('Admin account not found.');
    }

    const { admin, permissions, roles, isSuperAdmin } = access;

    if (!admin.isActive) {
      throw new UnauthorizedException('This admin account is disabled.');
    }

    // Password change, MFA change, role change, or deactivation all bump this, which kills
    // every token issued before it — without needing the token store to be reachable.
    if (admin.credentialsUpdatedAt.getTime() > payload.ver) {
      throw new UnauthorizedException('Admin session has been invalidated.');
    }

    return {
      id: admin.id,
      email: admin.email,
      fullName: admin.fullName,
      isActive: admin.isActive,
      mfaEnabled: admin.mfaEnabled,
      mustChangePassword: admin.mustChangePassword,
      permissions,
      roles,
      isSuperAdmin,
      credentialsUpdatedAt: admin.credentialsUpdatedAt,
      sessionId: payload.sid,
      tokenId: payload.jti,
    };
  }
}
