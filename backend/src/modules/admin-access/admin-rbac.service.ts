import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AdminUserEntity } from './entities/admin-user.entity';
import { AdminPermission, SUPER_ADMIN_ROLE_SLUG, filterKnownPermissions } from './admin-permissions';

export type ResolvedAdminAccess = {
  admin: AdminUserEntity;
  permissions: AdminPermission[];
  roles: { id: string; slug: string; name: string }[];
  isSuperAdmin: boolean;
};

/**
 * Resolves an admin's effective permissions from their role assignments.
 *
 * Resolution happens **per request**, in `AdminJwtStrategy` — permissions are never carried
 * in the token. That costs two joins per authenticated call and buys a property worth far
 * more: revoking a role, disabling an account, or editing a role's permissions takes effect
 * on the admin's very next request, with no cache to invalidate and no dependence on Redis
 * being up. Caching this is a later optimisation and must come with explicit invalidation,
 * not a TTL.
 */
@Injectable()
export class AdminRbacService {
  constructor(
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepository: Repository<AdminUserEntity>,
  ) {}

  async findActiveById(adminUserId: string) {
    return this.adminUserRepository.findOne({
      where: { id: adminUserId, deletedAt: IsNull() },
      relations: { roleAssignments: { role: { permissions: true } } },
    });
  }

  async resolveAccess(adminUserId: string): Promise<ResolvedAdminAccess | null> {
    const admin = await this.findActiveById(adminUserId);
    if (!admin) {
      return null;
    }

    return this.describeAccess(admin);
  }

  /**
   * Requires `roleAssignments.role.permissions` to be loaded; callers that build the entity
   * themselves must hydrate those relations or every admin resolves to zero permissions.
   */
  describeAccess(admin: AdminUserEntity): ResolvedAdminAccess {
    const assignments = admin.roleAssignments ?? [];

    const roles = assignments
      .filter((assignment) => Boolean(assignment.role))
      .map((assignment) => ({
        id: assignment.role.id,
        slug: assignment.role.slug,
        name: assignment.role.name,
      }));

    const grantedKeys = assignments.flatMap((assignment) =>
      (assignment.role?.permissions ?? []).map((permission) => permission.permissionKey),
    );

    return {
      admin,
      permissions: filterKnownPermissions(grantedKeys),
      roles,
      isSuperAdmin: roles.some((role) => role.slug === SUPER_ADMIN_ROLE_SLUG),
    };
  }

  /** Used to block the last Super Admin from being deleted, disabled, or demoted. */
  async countActiveSuperAdmins(excludeAdminUserId?: string) {
    const builder = this.adminUserRepository
      .createQueryBuilder('admin')
      .innerJoin('admin.roleAssignments', 'assignment')
      .innerJoin('assignment.role', 'role')
      .where('admin.deletedAt IS NULL')
      .andWhere('admin.isActive = true')
      .andWhere('role.slug = :slug', { slug: SUPER_ADMIN_ROLE_SLUG });

    if (excludeAdminUserId) {
      builder.andWhere('admin.id != :excludeAdminUserId', { excludeAdminUserId });
    }

    return builder.getCount();
  }
}
