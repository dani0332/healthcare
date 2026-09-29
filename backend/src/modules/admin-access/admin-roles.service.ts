import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Not, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { mapAdminRole } from './admin-access.mapper';
import {
  ADMIN_PERMISSION_GROUPS,
  SUPER_ADMIN_ROLE_SLUG,
  isKnownAdminPermission,
} from './admin-permissions';
import { CreateAdminRoleDto, UpdateAdminRoleDto } from './dto/admin-role.dto';
import { AdminRolePermissionEntity } from './entities/admin-role-permission.entity';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserRoleEntity } from './entities/admin-user-role.entity';

function slugify(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

@Injectable()
export class AdminRolesService {
  private readonly logger = new Logger(AdminRolesService.name);

  constructor(
    @InjectRepository(AdminRoleEntity)
    private readonly roleRepository: Repository<AdminRoleEntity>,
    @InjectRepository(AdminUserRoleEntity)
    private readonly assignmentRepository: Repository<AdminUserRoleEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly dataSource: DataSource,
  ) {}

  private async audit(context: AdminAuditContext, action: string, roleId: string | null, metadata: Record<string, unknown> = {}) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType: 'admin_role',
          resourceId: roleId,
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

  /**
   * Rejects unknown permission keys loudly. `filterKnownPermissions` silently drops them at
   * read time, which is right for stored rows written by an older build — but on a write it
   * would leave the admin believing they granted something they did not.
   */
  private assertKnownPermissions(permissions: string[]) {
    const unknown = Array.from(new Set(permissions.filter((permission) => !isKnownAdminPermission(permission))));

    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown permission key(s): ${unknown.join(', ')}.`);
    }

    return Array.from(new Set(permissions));
  }

  private async requireRole(roleId: string) {
    const role = await this.roleRepository.findOne({ where: { id: roleId }, relations: { permissions: true } });
    if (!role) {
      throw new NotFoundException('Role not found.');
    }
    return role;
  }

  getPermissionCatalog() {
    return {
      groups: ADMIN_PERMISSION_GROUPS.map((group) => ({
        key: group.key,
        label: group.label,
        permissions: group.permissions.map((permission) => ({
          key: permission.key,
          label: permission.label,
          description: permission.description,
        })),
      })),
    };
  }

  async list() {
    const roles = await this.roleRepository.find({
      relations: { permissions: true },
      order: { isSystem: 'DESC', name: 'ASC' },
    });

    const counts = await this.assignmentRepository
      .createQueryBuilder('assignment')
      .select('assignment.role_id', 'roleId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('assignment.role_id')
      .getRawMany<{ roleId: string; count: string }>();

    const countByRole = new Map(counts.map((row) => [row.roleId, Number(row.count)]));

    return { roles: roles.map((role) => mapAdminRole(role, SUPER_ADMIN_ROLE_SLUG, countByRole.get(role.id) ?? 0)) };
  }

  async getById(roleId: string) {
    const role = await this.requireRole(roleId);
    const assignedAdminCount = await this.assignmentRepository.count({ where: { roleId } });
    return mapAdminRole(role, SUPER_ADMIN_ROLE_SLUG, assignedAdminCount);
  }

  async create(dto: CreateAdminRoleDto, context: AdminAuditContext) {
    const permissions = this.assertKnownPermissions(dto.permissions);
    const slug = slugify(dto.name);

    if (!slug) {
      throw new BadRequestException('Role name must contain at least one letter or number.');
    }

    const existing = await this.roleRepository.findOne({ where: { slug } });
    if (existing) {
      throw new ConflictException('A role with a similar name already exists.');
    }

    const role = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(AdminRoleEntity, {
          slug,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          isSystem: false,
        }),
      );

      if (permissions.length > 0) {
        await manager.save(
          permissions.map((permissionKey) =>
            manager.create(AdminRolePermissionEntity, { roleId: saved.id, permissionKey }),
          ),
        );
      }

      return saved;
    });

    await this.audit(context, 'admin_role_created', role.id, { slug, name: role.name, permissions });
    return this.getById(role.id);
  }

  async update(roleId: string, dto: UpdateAdminRoleDto, context: AdminAuditContext) {
    const role = await this.requireRole(roleId);

    if (role.slug === SUPER_ADMIN_ROLE_SLUG && dto.permissions) {
      throw new ForbiddenException(
        'The Super Admin role always holds every permission and cannot be edited. Create a separate role instead.',
      );
    }

    // The other half of "no admin edits their own authority" — `AdminUsersService.update`
    // blocks changing your own role *assignments*, and this blocks reaching the same result
    // by editing the permissions of a role you happen to hold. Without it, an admin can
    // remove `roles.write` from their own role and lock themselves out of RBAC entirely.
    // Renaming or re-describing the role is still allowed; only the permission set is frozen.
    if (dto.permissions && context.adminUserId) {
      const holdsThisRole = await this.assignmentRepository.count({
        where: { roleId, adminUserId: context.adminUserId },
      });

      if (holdsThisRole > 0) {
        throw new ForbiddenException(
          'You hold this role, so you cannot change the permissions it grants. Ask another admin to make this change.',
        );
      }
    }

    const changes: Record<string, unknown> = {};

    if (typeof dto.name === 'string' && dto.name.trim() !== role.name) {
      const nextSlug = slugify(dto.name);
      if (!nextSlug) {
        throw new BadRequestException('Role name must contain at least one letter or number.');
      }

      // System role slugs are referenced by seed data and code constants, so the display
      // name may change but the slug must not.
      if (!role.isSystem) {
        const clash = await this.roleRepository.findOne({ where: { slug: nextSlug, id: Not(roleId) } });
        if (clash) {
          throw new ConflictException('A role with a similar name already exists.');
        }
        changes.slug = { from: role.slug, to: nextSlug };
        role.slug = nextSlug;
      }

      changes.name = { from: role.name, to: dto.name.trim() };
      role.name = dto.name.trim();
    }

    if (typeof dto.description === 'string') {
      const nextDescription = dto.description.trim() || null;
      if (nextDescription !== role.description) {
        changes.description = { from: role.description, to: nextDescription };
        role.description = nextDescription;
      }
    }

    await this.roleRepository.save(role);

    if (dto.permissions) {
      const nextPermissions = this.assertKnownPermissions(dto.permissions);
      const currentPermissions = (role.permissions ?? []).map((permission) => permission.permissionKey).sort();
      const sortedNext = [...nextPermissions].sort();

      const identical =
        currentPermissions.length === sortedNext.length &&
        currentPermissions.every((permission, index) => permission === sortedNext[index]);

      if (!identical) {
        changes.permissions = { from: currentPermissions, to: sortedNext };

        await this.dataSource.transaction(async (manager) => {
          await manager.delete(AdminRolePermissionEntity, { roleId });
          if (nextPermissions.length > 0) {
            await manager.save(
              nextPermissions.map((permissionKey) => manager.create(AdminRolePermissionEntity, { roleId, permissionKey })),
            );
          }
        });
      }
    }

    if (Object.keys(changes).length > 0) {
      await this.audit(context, 'admin_role_updated', roleId, changes);
    }

    return this.getById(roleId);
  }

  async remove(roleId: string, context: AdminAuditContext) {
    const role = await this.requireRole(roleId);

    if (role.isSystem) {
      throw new ForbiddenException('Built-in roles cannot be deleted. Disable the admins assigned to it instead.');
    }

    const assignedAdminCount = await this.assignmentRepository.count({ where: { roleId } });
    if (assignedAdminCount > 0) {
      throw new ConflictException(
        `This role is still assigned to ${assignedAdminCount} admin${assignedAdminCount === 1 ? '' : 's'}. Reassign them first.`,
      );
    }

    await this.roleRepository.delete(roleId);
    await this.audit(context, 'admin_role_deleted', roleId, { slug: role.slug, name: role.name });

    return { deleted: true };
  }
}
