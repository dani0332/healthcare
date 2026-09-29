import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { DataSource, ILike, In, IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { PasswordService } from '../auth/services/password.service';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { AdminSessionService } from '../admin-auth/services/admin-session.service';
import { AdminRbacService } from './admin-rbac.service';
import { mapAdminUser } from './admin-access.mapper';
import { SUPER_ADMIN_ROLE_SLUG } from './admin-permissions';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { ListAdminUsersQueryDto } from './dto/list-admin-users-query.dto';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserRoleEntity } from './entities/admin-user-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';

/**
 * Cryptographically random, and guaranteed to satisfy the password policy by construction —
 * a rejection-sampling loop here could otherwise spin on an unlucky draw.
 */
function generateTemporaryPassword(length = 20) {
  const bytes = randomBytes(length);
  const characters = Array.from(bytes, (byte) => PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length]);

  characters[0] = 'A';
  characters[1] = 'a';
  characters[2] = '7';
  characters[3] = '!';

  // Fisher-Yates with a fresh random source so the guaranteed characters do not sit in
  // fixed positions.
  const shuffleBytes = randomBytes(characters.length);
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapWith = shuffleBytes[index] % (index + 1);
    [characters[index], characters[swapWith]] = [characters[swapWith], characters[index]];
  }

  return characters.join('');
}

@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepository: Repository<AdminUserEntity>,
    @InjectRepository(AdminRoleEntity)
    private readonly roleRepository: Repository<AdminRoleEntity>,
    @InjectRepository(AdminUserRoleEntity)
    private readonly assignmentRepository: Repository<AdminUserRoleEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly passwordService: PasswordService,
    private readonly rbacService: AdminRbacService,
    private readonly sessionService: AdminSessionService,
    private readonly dataSource: DataSource,
  ) {}

  private async audit(
    context: AdminAuditContext,
    action: string,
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
          resourceType: 'admin_user',
          resourceId,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata,
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write admin audit entry "${action}": ${(error as Error).message}`);
    }
  }

  private async requireAdmin(adminUserId: string) {
    const admin = await this.rbacService.findActiveById(adminUserId);
    if (!admin) {
      throw new NotFoundException('Admin account not found.');
    }
    return admin;
  }

  private async resolveRoles(roleIds: string[]) {
    const roles = await this.roleRepository.find({ where: { id: In(roleIds) } });

    if (roles.length !== new Set(roleIds).size) {
      const found = new Set(roles.map((role) => role.id));
      const missing = roleIds.filter((roleId) => !found.has(roleId));
      throw new BadRequestException(`Unknown role id(s): ${missing.join(', ')}.`);
    }

    return roles;
  }

  /**
   * Refuses any change that would leave the platform with no active Super Admin. Without
   * this, one careless edit locks every admin out of role management permanently.
   */
  private async assertNotLastSuperAdmin(adminUserId: string, action: string) {
    const admin = await this.rbacService.findActiveById(adminUserId);
    const isSuperAdmin = (admin?.roleAssignments ?? []).some((assignment) => assignment.role?.slug === SUPER_ADMIN_ROLE_SLUG);

    if (!isSuperAdmin) {
      return;
    }

    const remaining = await this.rbacService.countActiveSuperAdmins(adminUserId);
    if (remaining === 0) {
      throw new ConflictException(`Cannot ${action} the only active Super Admin. Promote another admin first.`);
    }
  }

  async list(query: ListAdminUsersQueryDto) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const search = query.search?.trim();

    const builder = this.adminUserRepository
      .createQueryBuilder('admin')
      .leftJoinAndSelect('admin.roleAssignments', 'assignment')
      .leftJoinAndSelect('assignment.role', 'role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('admin.deletedAt IS NULL')
      .orderBy('admin.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    if (search) {
      builder.andWhere('(admin.email ILIKE :search OR admin.fullName ILIKE :search)', {
        search: `%${search.replace(/[%_]/g, '\\$&')}%`,
      });
    }

    if (query.status === 'active') {
      builder.andWhere('admin.isActive = true');
    } else if (query.status === 'disabled') {
      builder.andWhere('admin.isActive = false');
    }

    const [admins, total] = await builder.getManyAndCount();

    return {
      admins: admins.map((admin) => mapAdminUser(admin, SUPER_ADMIN_ROLE_SLUG)),
      total,
      page,
      pageSize,
    };
  }

  async getById(adminUserId: string) {
    const admin = await this.requireAdmin(adminUserId);
    return mapAdminUser(admin, SUPER_ADMIN_ROLE_SLUG);
  }

  async create(dto: CreateAdminUserDto, context: AdminAuditContext) {
    const email = dto.email.trim().toLowerCase();

    const existing = await this.adminUserRepository.findOne({ where: { email }, withDeleted: true });
    if (existing) {
      throw new ConflictException('An admin account with that email already exists.');
    }

    const roles = await this.resolveRoles(dto.roleIds);
    const temporaryPassword = dto.temporaryPassword ?? generateTemporaryPassword();
    const passwordHash = await this.passwordService.hash(temporaryPassword);

    const created = await this.dataSource.transaction(async (manager) => {
      const admin = await manager.save(
        manager.create(AdminUserEntity, {
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          isActive: true,
          // Always true: the creating admin knows this password, so it cannot remain the
          // account's real credential.
          mustChangePassword: true,
          credentialsUpdatedAt: new Date(),
          createdByAdminId: context.adminUserId,
        }),
      );

      await manager.save(
        roles.map((role) =>
          manager.create(AdminUserRoleEntity, {
            adminUserId: admin.id,
            roleId: role.id,
            assignedByAdminId: context.adminUserId,
          }),
        ),
      );

      return admin;
    });

    await this.audit(context, 'admin_user_created', created.id, {
      email,
      roles: roles.map((role) => role.slug),
    });

    return {
      admin: await this.getById(created.id),
      // Returned once, never stored in plaintext, never recoverable afterwards.
      temporaryPassword,
    };
  }

  async update(adminUserId: string, dto: UpdateAdminUserDto, context: AdminAuditContext) {
    const admin = await this.requireAdmin(adminUserId);
    const changes: Record<string, unknown> = {};

    if (dto.isActive === false) {
      if (adminUserId === context.adminUserId) {
        throw new BadRequestException('You cannot disable your own admin account.');
      }
      await this.assertNotLastSuperAdmin(adminUserId, 'disable');
    }

    if (typeof dto.fullName === 'string' && dto.fullName.trim() !== admin.fullName) {
      changes.fullName = { from: admin.fullName, to: dto.fullName.trim() };
      admin.fullName = dto.fullName.trim();
    }

    if (typeof dto.isActive === 'boolean' && dto.isActive !== admin.isActive) {
      changes.isActive = { from: admin.isActive, to: dto.isActive };
      admin.isActive = dto.isActive;
      // Kills live sessions immediately rather than at token expiry.
      admin.credentialsUpdatedAt = new Date();
    }

    if (dto.roleIds) {
      const roles = await this.resolveRoles(dto.roleIds);
      const nextRoleIds = new Set(roles.map((role) => role.id));
      const currentRoleIds = new Set((admin.roleAssignments ?? []).map((assignment) => assignment.roleId));

      const sameRoles =
        nextRoleIds.size === currentRoleIds.size && [...nextRoleIds].every((roleId) => currentRoleIds.has(roleId));

      // Nobody edits their own authority, Super Admin included. Escalation is the obvious
      // reason, but the common one is an accident: granting yourself a role, or dropping one,
      // changes the permissions the console is mid-render against. Routing every such change
      // through a second admin keeps the acting session's authority fixed for its lifetime.
      if (adminUserId === context.adminUserId && !sameRoles) {
        throw new BadRequestException(
          'You cannot change your own roles or permissions. Ask another Super Admin to make this change.',
        );
      }

      const losingSuperAdmin =
        (admin.roleAssignments ?? []).some((assignment) => assignment.role?.slug === SUPER_ADMIN_ROLE_SLUG) &&
        !roles.some((role) => role.slug === SUPER_ADMIN_ROLE_SLUG);

      if (losingSuperAdmin) {
        if (adminUserId === context.adminUserId) {
          throw new BadRequestException('You cannot remove your own Super Admin role.');
        }
        await this.assertNotLastSuperAdmin(adminUserId, 'demote');
      }

      if (!sameRoles) {
        changes.roles = {
          from: (admin.roleAssignments ?? []).map((assignment) => assignment.role?.slug).filter(Boolean),
          to: roles.map((role) => role.slug),
        };

        await this.dataSource.transaction(async (manager) => {
          await manager.delete(AdminUserRoleEntity, { adminUserId });
          await manager.save(
            roles.map((role) =>
              manager.create(AdminUserRoleEntity, {
                adminUserId,
                roleId: role.id,
                assignedByAdminId: context.adminUserId,
              }),
            ),
          );
        });

        // Deliberately does NOT bump `credentialsUpdatedAt`.
        //
        // `AdminJwtStrategy` re-resolves permissions from the database on every request, so a
        // role change already takes effect on the target's very next call — the bump bought
        // no security. What it did buy was a hard sign-out: `ver` is checked against the
        // refresh token too (`AdminAuthService.refresh`), so the target could not silently
        // refresh and was bounced to the login screen mid-task. Revocation that needs to end
        // a session outright goes through `forceSignOut`, which says so in the audit log.
      }
    }

    await this.adminUserRepository.save(admin);

    if (Object.keys(changes).length > 0) {
      await this.audit(context, 'admin_user_updated', adminUserId, changes);
    }

    return this.getById(adminUserId);
  }

  async remove(adminUserId: string, context: AdminAuditContext) {
    if (adminUserId === context.adminUserId) {
      throw new BadRequestException('You cannot delete your own admin account.');
    }

    const admin = await this.requireAdmin(adminUserId);
    await this.assertNotLastSuperAdmin(adminUserId, 'delete');

    admin.isActive = false;
    admin.credentialsUpdatedAt = new Date();
    await this.adminUserRepository.save(admin);
    await this.adminUserRepository.softDelete(adminUserId);
    await this.sessionService.revokeAllSessions(adminUserId);

    await this.audit(context, 'admin_user_deleted', adminUserId, { email: admin.email });
    return { deleted: true };
  }

  async resetPassword(adminUserId: string, context: AdminAuditContext) {
    const admin = await this.requireAdmin(adminUserId);
    const temporaryPassword = generateTemporaryPassword();

    admin.passwordHash = await this.passwordService.hash(temporaryPassword);
    admin.mustChangePassword = true;
    admin.failedLoginAttempts = 0;
    admin.lockedUntil = null;
    admin.credentialsUpdatedAt = new Date();
    await this.adminUserRepository.save(admin);
    await this.sessionService.revokeAllSessions(adminUserId);

    await this.audit(context, 'admin_user_password_reset', adminUserId, { email: admin.email });
    return { temporaryPassword };
  }

  /**
   * Clears the second factor so a locked-out admin can re-enrol. Also ends their sessions —
   * an account mid-MFA-reset should not keep an authenticated session alive.
   */
  async resetMfa(adminUserId: string, context: AdminAuditContext) {
    const admin = await this.requireAdmin(adminUserId);

    admin.mfaEnabled = false;
    admin.mfaSecret = null;
    admin.mfaBackupCodesHash = null;
    admin.credentialsUpdatedAt = new Date();
    await this.adminUserRepository.save(admin);
    await this.sessionService.revokeAllSessions(adminUserId);

    await this.audit(context, 'admin_user_mfa_reset', adminUserId, { email: admin.email });
    return this.getById(adminUserId);
  }

  async unlock(adminUserId: string, context: AdminAuditContext) {
    const admin = await this.requireAdmin(adminUserId);
    admin.failedLoginAttempts = 0;
    admin.lockedUntil = null;
    await this.adminUserRepository.save(admin);

    await this.audit(context, 'admin_user_unlocked', adminUserId, { email: admin.email });
    return this.getById(adminUserId);
  }

  async forceSignOut(adminUserId: string, context: AdminAuditContext) {
    const admin = await this.requireAdmin(adminUserId);

    // Bumping the row is what actually ends the sessions; revoking families is the
    // optimisation that stops the refresh token too. The former works even with Redis down.
    admin.credentialsUpdatedAt = new Date();
    await this.adminUserRepository.save(admin);
    await this.sessionService.revokeAllSessions(adminUserId);

    await this.audit(context, 'admin_user_force_signed_out', adminUserId, { email: admin.email });
    return { signedOut: true };
  }

  /** Used by the roles service to block deleting a role that is still in use. */
  async countAssignmentsForRole(roleId: string) {
    return this.assignmentRepository.count({ where: { roleId } });
  }

  async findByEmailIncludingDeleted(email: string) {
    return this.adminUserRepository.findOne({ where: { email: ILike(email) }, withDeleted: true });
  }

  async countActive() {
    return this.adminUserRepository.count({ where: { deletedAt: IsNull(), isActive: true } });
  }
}
