import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { PasswordService } from '../auth/services/password.service';
import { SUPER_ADMIN_ROLE_SLUG } from './admin-permissions';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserRoleEntity } from './entities/admin-user-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

/** Mirrors `AdminChangePasswordDto` so the bootstrap password cannot be weaker than one an admin may choose. */
const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;

/**
 * Creates the first Super Admin from the environment, once.
 *
 * ## The guard is "no admin accounts exist", not "this email is missing"
 *
 * Keying on the email would make the environment a permanent back door: rotate
 * `BOOTSTRAP_ADMIN_EMAIL` and a restart mints another Super Admin, forever. Keying on an
 * empty table means the variables matter exactly once — on a fresh install — and are inert
 * on every boot after that, however they are edited.
 *
 * It also leaves a deliberate recovery path: if every admin is deleted, the next restart
 * rebuilds one. That is the reason to remove the variables from a running environment once
 * the real account exists, which the log message says out loud.
 *
 * ## The credential is never a standing password
 *
 * The account is created with `mustChangePassword`, so the value from the environment buys
 * exactly one sign-in. `AdminPermissionsGuard` refuses every other admin endpoint until it is
 * replaced, and with `ADMIN_MFA_REQUIRED` on (the default) a second factor is enrolled first.
 *
 * Runs at `OnApplicationBootstrap` rather than `OnModuleInit` so TypeORM has finished
 * applying migrations — on a genuinely fresh database the tables do not exist before that.
 */
@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepository: Repository<AdminUserEntity>,
    @InjectRepository(AdminRoleEntity)
    private readonly roleRepository: Repository<AdminRoleEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly passwordService: PasswordService,
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap() {
    try {
      await this.bootstrapSuperAdmin();
    } catch (error) {
      // A bootstrap failure must never stop the API from serving. The console simply stays
      // unreachable until an admin is created, which the log explains how to do.
      this.logger.error(`Admin bootstrap failed: ${(error as Error).message}`);
    }
  }

  async bootstrapSuperAdmin(): Promise<{ created: boolean; reason: string }> {
    const env = getEnvironment();
    const email = env.bootstrapAdminEmail.toLowerCase();
    const password = env.bootstrapAdminPassword;

    if (!email && !password) {
      return { created: false, reason: 'not_configured' };
    }

    if (!email || !password) {
      this.logger.warn(
        'Admin bootstrap skipped: set BOTH BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD, or neither.',
      );
      return { created: false, reason: 'incomplete_configuration' };
    }

    if (!email.includes('@')) {
      this.logger.error(`Admin bootstrap skipped: "${email}" is not a valid email address.`);
      return { created: false, reason: 'invalid_email' };
    }

    if (!PASSWORD_POLICY.test(password)) {
      // Refused rather than accepted-and-flagged: a weak password on an account that can
      // reach every admin endpoint is worth failing loudly over, even though it is temporary.
      this.logger.error(
        'Admin bootstrap skipped: BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters and include upper case, lower case, a number, and a symbol.',
      );
      return { created: false, reason: 'weak_password' };
    }

    const existingCount = await this.adminUserRepository.count({ where: { deletedAt: IsNull() } });
    if (existingCount > 0) {
      this.logger.log(
        `Admin bootstrap skipped in ${env.appEnvironment}: ${existingCount} admin account(s) already exist.`,
      );
      return { created: false, reason: 'already_bootstrapped' };
    }

    const superAdminRole = await this.roleRepository.findOne({ where: { slug: SUPER_ADMIN_ROLE_SLUG } });
    if (!superAdminRole) {
      this.logger.error('Admin bootstrap skipped: the Super Admin role is missing. Run the database migrations first.');
      return { created: false, reason: 'missing_role' };
    }

    const passwordHash = await this.passwordService.hash(password);

    try {
      const created = await this.dataSource.transaction(async (manager) => {
        const admin = await manager.save(
          manager.create(AdminUserEntity, {
            email,
            fullName: env.bootstrapAdminName || this.deriveName(email),
            passwordHash,
            isActive: true,
            // The whole point: the environment value is good for one sign-in.
            mustChangePassword: true,
            credentialsUpdatedAt: new Date(),
          }),
        );

        await manager.save(manager.create(AdminUserRoleEntity, { adminUserId: admin.id, roleId: superAdminRole.id }));

        return admin;
      });

      await this.recordAudit(created);

      this.logger.log(`Bootstrap Super Admin created in ${env.appEnvironment}: ${created.email}`);
      this.logger.log('Sign in at /admin. You will be asked to set a new password before the console unlocks.');
      this.logger.warn(
        'Remove BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD from this environment now that an admin exists.',
      );

      return { created: true, reason: 'created' };
    } catch (error) {
      // Two instances booting together both pass the count check; the partial unique index on
      // email lets exactly one win. The loser treats it as success, because it is.
      if (this.isUniqueViolation(error)) {
        this.logger.log('Admin bootstrap skipped: another instance created the Super Admin first.');
        return { created: false, reason: 'already_bootstrapped' };
      }

      throw error;
    }
  }

  private deriveName(email: string) {
    const localPart = email.split('@')[0] ?? '';
    const cleaned = localPart.replace(/[._-]+/g, ' ').trim();

    const titled = cleaned
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');

    return titled || 'Super Admin';
  }

  private isUniqueViolation(error: unknown) {
    return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505';
  }

  private async recordAudit(admin: AdminUserEntity) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: admin.id,
          userEmail: admin.email,
          userName: admin.fullName,
          action: 'admin_bootstrap_created',
          resourceType: 'admin_user',
          resourceId: admin.id,
          profileId: null,
          ipAddress: null,
          userAgent: null,
          metadata: {
            source: 'environment',
            role: SUPER_ADMIN_ROLE_SLUG,
            // Recorded because the AWS cluster names do not identify the environment.
            environment: getEnvironment().appEnvironment,
          },
        }),
      );
    } catch (error) {
      this.logger.error(`Could not record the bootstrap audit entry: ${(error as Error).message}`);
    }
  }
}
