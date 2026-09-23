import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { MfaService } from '../auth/services/mfa.service';
import { PasswordService } from '../auth/services/password.service';
import { AdminRbacService } from '../admin-access/admin-rbac.service';
import { AdminUserEntity } from '../admin-access/entities/admin-user.entity';
import { ADMIN_LOCKOUT_DURATION_MS, ADMIN_MAX_FAILED_LOGIN_ATTEMPTS } from './admin-auth.constants';
import { AdminAuditContext, AdminAuthResponseUser, AdminSessionUser } from './admin-auth.types';
import { AdminSessionService } from './services/admin-session.service';

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepository: Repository<AdminUserEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly passwordService: PasswordService,
    private readonly mfaService: MfaService,
    private readonly sessionService: AdminSessionService,
    private readonly rbacService: AdminRbacService,
  ) {}

  /**
   * Loads an admin including the `select: false` MFA columns, which the default finder omits.
   */
  private async loadWithSecrets(where: { id: string } | { email: string }) {
    const builder = this.adminUserRepository
      .createQueryBuilder('admin')
      .addSelect(['admin.mfaSecret', 'admin.mfaBackupCodesHash'])
      .leftJoinAndSelect('admin.roleAssignments', 'assignment')
      .leftJoinAndSelect('assignment.role', 'role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('admin.deletedAt IS NULL');

    if ('id' in where) {
      builder.andWhere('admin.id = :id', { id: where.id });
    } else {
      builder.andWhere('admin.email = :email', { email: where.email });
    }

    return builder.getOne();
  }

  private async recordAudit(
    context: AdminAuditContext,
    action: string,
    resourceType: string,
    resourceId: string | null,
    metadata: Record<string, unknown> = {},
  ) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType,
          resourceId,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata,
        }),
      );
    } catch (error) {
      // Never let an audit write failure block or reveal anything about an auth attempt.
      this.logger.error(`Failed to write admin audit entry "${action}": ${(error as Error).message}`);
    }
  }

  toResponseUser(admin: AdminUserEntity): AdminAuthResponseUser {
    const { permissions, roles, isSuperAdmin } = this.rbacService.describeAccess(admin);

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
      lastLoginAt: admin.lastLoginAt,
    };
  }

  private isLockedOut(admin: AdminUserEntity) {
    return Boolean(admin.lockedUntil && admin.lockedUntil.getTime() > Date.now());
  }

  private async registerFailedAttempt(admin: AdminUserEntity) {
    admin.failedLoginAttempts += 1;

    if (admin.failedLoginAttempts >= ADMIN_MAX_FAILED_LOGIN_ATTEMPTS) {
      admin.lockedUntil = new Date(Date.now() + ADMIN_LOCKOUT_DURATION_MS);
      admin.failedLoginAttempts = 0;
    }

    await this.adminUserRepository.save(admin);
  }

  private async clearFailedAttempts(admin: AdminUserEntity) {
    if (admin.failedLoginAttempts === 0 && !admin.lockedUntil) {
      return;
    }

    admin.failedLoginAttempts = 0;
    admin.lockedUntil = null;
    await this.adminUserRepository.save(admin);
  }

  /**
   * Step one of sign-in. Returns either an MFA challenge or, when MFA is not required, a
   * full session.
   *
   * Every failure path returns the same message and takes the same broad shape, so the
   * endpoint cannot be used to enumerate which admin emails exist.
   */
  async login(email: string, password: string, context: AdminAuditContext) {
    const normalizedEmail = normalizeEmail(email);
    const admin = await this.loadWithSecrets({ email: normalizedEmail });

    const genericFailure = new UnauthorizedException('Invalid email or password.');

    if (!admin) {
      // Spend comparable time on a miss so response timing does not leak account existence.
      await this.passwordService.compare(password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin');
      await this.recordAudit({ ...context, adminUserId: null }, 'admin_login_failed', 'admin_auth', null, {
        email: normalizedEmail,
        reason: 'unknown_account',
      });
      throw genericFailure;
    }

    const auditContext: AdminAuditContext = {
      ...context,
      adminUserId: admin.id,
      adminEmail: admin.email,
      adminFullName: admin.fullName,
    };

    if (this.isLockedOut(admin)) {
      await this.recordAudit(auditContext, 'admin_login_blocked', 'admin_auth', admin.id, { reason: 'locked_out' });
      throw new ForbiddenException('Too many failed attempts. Try again in a few minutes.');
    }

    const passwordMatches = await this.passwordService.compare(password, admin.passwordHash);
    if (!passwordMatches) {
      await this.registerFailedAttempt(admin);
      await this.recordAudit(auditContext, 'admin_login_failed', 'admin_auth', admin.id, { reason: 'bad_password' });
      throw genericFailure;
    }

    if (!admin.isActive) {
      await this.recordAudit(auditContext, 'admin_login_blocked', 'admin_auth', admin.id, { reason: 'disabled' });
      throw new ForbiddenException('This admin account is disabled.');
    }

    await this.clearFailedAttempts(admin);

    if (admin.mfaEnabled) {
      const challenge = await this.sessionService.issueChallengeToken(admin.id, 'admin_login_mfa');
      await this.recordAudit(auditContext, 'admin_login_mfa_challenged', 'admin_auth', admin.id, {});
      return { type: 'mfa_challenge' as const, admin, challenge };
    }

    if (this.env.adminMfaRequired) {
      // Password was correct but the account has no second factor yet. Hand out a scoped
      // enrolment challenge rather than a session, so console access stays closed until
      // TOTP is set up.
      const challenge = await this.sessionService.issueChallengeToken(admin.id, 'admin_mfa_setup', '30m');
      await this.recordAudit(auditContext, 'admin_mfa_enrollment_required', 'admin_auth', admin.id, {});
      return { type: 'mfa_enrollment' as const, admin, challenge };
    }

    const tokens = await this.completeLogin(admin, auditContext);
    return { type: 'session' as const, admin, tokens };
  }

  private async completeLogin(admin: AdminUserEntity, context: AdminAuditContext) {
    admin.lastLoginAt = new Date();
    admin.lastLoginIp = context.ipAddress ?? null;
    await this.adminUserRepository.save(admin);

    const tokens = await this.sessionService.issueSession(admin);
    await this.recordAudit(context, 'admin_login_succeeded', 'admin_auth', admin.id, { sessionId: tokens.sessionId });
    return tokens;
  }

  /** Step two of sign-in for an MFA-enabled admin. Accepts a TOTP code or a backup code. */
  async verifyLoginMfa(challengeToken: string, code: string, context: AdminAuditContext) {
    const payload = await this.sessionService.verifyChallengeToken(challengeToken, 'admin_login_mfa');
    const admin = await this.loadWithSecrets({ id: payload.sub });

    if (!admin || !admin.isActive || !admin.mfaEnabled || !admin.mfaSecret) {
      throw new UnauthorizedException('This sign-in attempt is no longer valid. Start again.');
    }

    const auditContext: AdminAuditContext = {
      ...context,
      adminUserId: admin.id,
      adminEmail: admin.email,
      adminFullName: admin.fullName,
    };

    const trimmedCode = code.trim();
    const secret = this.mfaService.decryptSecret(admin.mfaSecret);

    if (this.mfaService.verifyTotp(secret, trimmedCode)) {
      const tokens = await this.completeLogin(admin, auditContext);
      return { admin, tokens };
    }

    const backup = this.mfaService.consumeBackupCode(admin, trimmedCode.toUpperCase());
    if (backup.valid) {
      admin.mfaBackupCodesHash = backup.remainingHashes;
      await this.adminUserRepository.save(admin);
      await this.recordAudit(auditContext, 'admin_mfa_backup_code_used', 'admin_auth', admin.id, {
        remainingBackupCodes: backup.remainingHashes.length,
      });
      const tokens = await this.completeLogin(admin, auditContext);
      return { admin, tokens };
    }

    await this.registerFailedAttempt(admin);
    await this.recordAudit(auditContext, 'admin_login_failed', 'admin_auth', admin.id, { reason: 'bad_mfa_code' });
    throw new UnauthorizedException('That code is not valid.');
  }

  /** Generates a TOTP secret for an admin who does not yet have one. */
  async beginMfaEnrollment(challengeToken: string) {
    const payload = await this.sessionService.verifyChallengeToken(challengeToken, 'admin_mfa_setup');
    const admin = await this.loadWithSecrets({ id: payload.sub });

    if (!admin || !admin.isActive) {
      throw new UnauthorizedException('This enrolment attempt is no longer valid.');
    }

    if (admin.mfaEnabled) {
      throw new BadRequestException('Two-factor authentication is already enabled on this account.');
    }

    const { secret, otpauthUrl } = this.mfaService.generateSecret(admin.email);
    // Stored encrypted but not yet enabled — the account only becomes MFA-protected once a
    // code generated from this secret is proven in confirmMfaEnrollment.
    admin.mfaSecret = this.mfaService.encryptSecret(secret);
    await this.adminUserRepository.save(admin);

    return { admin, secret, otpauthUrl };
  }

  async confirmMfaEnrollment(challengeToken: string, code: string, context: AdminAuditContext) {
    const payload = await this.sessionService.verifyChallengeToken(challengeToken, 'admin_mfa_setup');
    const admin = await this.loadWithSecrets({ id: payload.sub });

    if (!admin || !admin.isActive || !admin.mfaSecret) {
      throw new UnauthorizedException('This enrolment attempt is no longer valid. Start again.');
    }

    const secret = this.mfaService.decryptSecret(admin.mfaSecret);
    if (!this.mfaService.verifyTotp(secret, code.trim())) {
      throw new UnauthorizedException('That code is not valid.');
    }

    const backupCodes = this.mfaService.generateBackupCodes();
    admin.mfaEnabled = true;
    admin.mfaBackupCodesHash = this.mfaService.hashBackupCodes(backupCodes);
    admin.credentialsUpdatedAt = new Date();
    await this.adminUserRepository.save(admin);

    const auditContext: AdminAuditContext = {
      ...context,
      adminUserId: admin.id,
      adminEmail: admin.email,
      adminFullName: admin.fullName,
    };

    await this.recordAudit(auditContext, 'admin_mfa_enabled', 'admin_auth', admin.id, {});
    const tokens = await this.completeLogin(admin, auditContext);

    return { admin, tokens, backupCodes };
  }

  async refresh(refreshToken: string) {
    const payload = await this.sessionService.verifyRefreshToken(refreshToken);
    const admin = await this.loadWithSecrets({ id: payload.sub });

    if (!admin || !admin.isActive) {
      throw new UnauthorizedException('Admin session is no longer valid.');
    }

    if (admin.credentialsUpdatedAt.getTime() > payload.ver) {
      throw new UnauthorizedException('Admin session has been invalidated.');
    }

    const tokens = await this.sessionService.rotateSession(admin, payload.sid, payload.jti);
    return { admin, tokens };
  }

  async logout(admin: AdminSessionUser, context: AdminAuditContext) {
    await this.sessionService.revokeSession(
      admin.id,
      admin.sessionId,
      admin.tokenId,
      new Date(Date.now() + this.sessionService.accessTokenTtlMs()),
    );
    await this.recordAudit(context, 'admin_logout', 'admin_auth', admin.id, { sessionId: admin.sessionId });
  }

  async changePassword(adminSession: AdminSessionUser, currentPassword: string, newPassword: string, context: AdminAuditContext) {
    const admin = await this.adminUserRepository.findOne({ where: { id: adminSession.id, deletedAt: IsNull() } });
    if (!admin) {
      throw new UnauthorizedException('Admin account not found.');
    }

    if (!(await this.passwordService.compare(currentPassword, admin.passwordHash))) {
      throw new UnauthorizedException('Your current password is not correct.');
    }

    if (await this.passwordService.compare(newPassword, admin.passwordHash)) {
      throw new BadRequestException('Choose a password you have not used before.');
    }

    admin.passwordHash = await this.passwordService.hash(newPassword);
    admin.mustChangePassword = false;
    // Invalidates every outstanding token for this admin, including the one making this
    // request — the controller immediately issues a fresh session so they stay signed in.
    admin.credentialsUpdatedAt = new Date();
    await this.adminUserRepository.save(admin);

    await this.sessionService.revokeAllSessions(admin.id);
    await this.recordAudit(context, 'admin_password_changed', 'admin_auth', admin.id, {});

    const reloaded = await this.loadWithSecrets({ id: admin.id });
    const tokens = await this.sessionService.issueSession(reloaded ?? admin);

    return { admin: reloaded ?? admin, tokens };
  }

  async getSession(adminSession: AdminSessionUser) {
    const admin = await this.rbacService.findActiveById(adminSession.id);
    if (!admin) {
      throw new UnauthorizedException('Admin account not found.');
    }

    return this.toResponseUser(admin);
  }
}
