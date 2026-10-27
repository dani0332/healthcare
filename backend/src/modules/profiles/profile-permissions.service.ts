import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { CareProfileEntity } from './entities/care-profile.entity';
import { ProfileRoleEntity } from './entities/profile-role.entity';
import { resolveMemberRole } from './profile-role.resolver';
import {
  ALL_PROFILE_PERMISSIONS,
  filterKnownProfilePermissions,
  permissionsForSystemRole,
  PROFILE_MODULES,
  SYSTEM_PROFILE_ROLES,
  closestLegacyRole,
  grantsCircleManagement,
  grantsRecordWrite,
} from './profile-permissions';

export type ResolvedProfileAccess = {
  profileId: string;
  isOwner: boolean;
  roleSlug: string | null;
  roleName: string | null;
  permissions: Set<string>;
  /** True when the role grants any action that changes something. */
  canEdit: boolean;
  canManageCircle: boolean;
};

/**
 * Resolves and manages what each member of a care profile may do.
 *
 * ## Resolution order
 *
 * 1. The **owner** has everything, always. Ownership is not a role and cannot be edited
 *    away — otherwise an owner could lock themselves out of their own relative's records
 *    with no way back, which is the profile-level version of the admin lockout this project
 *    has already been bitten by.
 * 2. A member with a `role_id` gets that role's permissions.
 * 3. A member without one — everybody invited before roles became rows — resolves through
 *    their legacy enum to the matching system role. Those defaults are written to match
 *    what `canEdit` and `canManageCircle` already allowed, so nobody's access changes on
 *    the day this ships.
 *
 * Anyone else gets nothing.
 */
@Injectable()
export class ProfilePermissionsService {
  constructor(
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly memberRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(ProfileRoleEntity)
    private readonly roleRepository: Repository<ProfileRoleEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async resolve(userId: string, profileId: string): Promise<ResolvedProfileAccess> {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId, deletedAt: IsNull() },
      select: { id: true, ownerId: true },
    });
    if (!profile) throw new NotFoundException('Care profile not found.');

    if (profile.ownerId === userId) {
      return {
        profileId,
        isOwner: true,
        roleSlug: 'owner',
        roleName: 'Owner',
        permissions: new Set(ALL_PROFILE_PERMISSIONS),
        canEdit: true,
        canManageCircle: true,
      };
    }

    const member = await this.memberRepository.findOne({
      where: { profileId, userId, status: CircleMemberStatus.ACTIVE, inviteAccepted: true },
    });

    if (!member) {
      return {
        profileId,
        isOwner: false,
        roleSlug: null,
        roleName: null,
        permissions: new Set<string>(),
        canEdit: false,
        canManageCircle: false,
      };
    }

    const resolved = await resolveMemberRole(this.roleRepository, profileId, member);
    const permissions = resolved.permissions;

    return {
      profileId,
      isOwner: false,
      roleSlug: resolved.slug,
      roleName: resolved.name,
      permissions: new Set(permissions),
      canEdit: grantsRecordWrite(permissions),
      // Managing who has access is itself a permission now, rather than a role name check.
      canManageCircle: grantsCircleManagement(permissions),
    };
  }

  /** Throws unless the user holds the permission on that profile. */
  async require(userId: string, profileId: string, permission: string): Promise<ResolvedProfileAccess> {
    const access = await this.resolve(userId, profileId);

    if (!access.permissions.has(permission)) {
      // Deliberately not naming the permission key: the person on the other end of this is
      // a caregiver, not an engineer, and the key means nothing to them.
      throw new ForbiddenException('Your access to this care profile does not allow that.');
    }

    return access;
  }

  // --- Role management ----------------------------------------------------

  /**
   * What to store on a care circle member for a chosen role.
   *
   * A built-in role is stored as the enum alone, with no `role_id`: resolution finds that
   * profile's override by slug, so a member stays on the built-in role even after the owner
   * edits what it grants. A custom role is stored as a `role_id`, plus the closest enum so
   * the code that still reads `member.role` degrades sensibly.
   *
   * Does not check permissions: every caller has already established that this user may
   * manage the circle on this profile.
   */
  async resolveAssignableRole(profileId: string, roleSlug: string) {
    const slug = roleSlug.trim().toLowerCase();

    if (slug === 'owner') {
      throw new BadRequestException('Ownership cannot be granted to a care circle member.');
    }

    if (SYSTEM_PROFILE_ROLES.some((role) => role.slug === slug)) {
      return { roleId: null, legacyRole: slug as 'admin' | 'editor' | 'caregiver' | 'viewer' };
    }

    const role = await this.roleRepository.findOne({ where: { profileId, slug } });
    if (!role || role.isSystem) {
      throw new BadRequestException('That role does not exist on this care profile.');
    }

    return { roleId: role.id, legacyRole: closestLegacyRole(filterKnownProfilePermissions(role.permissions)) };
  }

  /**
   * Every role available on a profile: the shared system ones and that profile's own.
   *
   * System roles are returned from code rather than requiring seeded rows, so a profile
   * created before any of this existed still offers the full set.
   */
  async listRoles(userId: string, profileId: string) {
    await this.require(userId, profileId, 'circle.view');

    const rows = await this.roleRepository.find({ where: { profileId }, order: { name: 'ASC' } });
    const overrides = new Map(rows.filter((row) => row.isSystem).map((row) => [row.slug, row]));
    const custom = rows.filter((row) => !row.isSystem);

    return {
      modules: PROFILE_MODULES,
      roles: [
        {
          id: null,
          slug: 'owner',
          name: 'Owner',
          description: 'The person who created this profile. Always has full access.',
          isSystem: true,
          isEditable: false,
          isCustomised: false,
          permissions: [...ALL_PROFILE_PERMISSIONS],
        },
        ...SYSTEM_PROFILE_ROLES.map((definition) => {
          const row = overrides.get(definition.slug);
          return {
            id: row?.id ?? null,
            slug: definition.slug,
            name: definition.name,
            description: definition.description,
            isSystem: true,
            // Editable in the sense that an owner may change what it grants. The role itself
            // cannot be renamed or deleted out of existence, only reset to these defaults.
            isEditable: true,
            isCustomised: Boolean(row),
            permissions: row ? filterKnownProfilePermissions(row.permissions) : definition.permissions,
            defaultPermissions: definition.permissions,
          };
        }),
        ...custom.map((role) => ({
          id: role.id,
          slug: role.slug,
          name: role.name,
          description: role.description,
          isSystem: false,
          isEditable: true,
          isCustomised: true,
          permissions: filterKnownProfilePermissions(role.permissions),
        })),
      ],
    };
  }

  async createRole(
    userId: string,
    profileId: string,
    input: { name: string; description?: string; permissions: string[] },
    context: { ipAddress: string | null; userAgent: string | null; userEmail: string | null },
  ) {
    await this.require(userId, profileId, 'circle.edit');

    const name = input.name.trim();
    if (!name) throw new BadRequestException('Give the role a name.');

    const slug = slugify(name);
    if (SYSTEM_PROFILE_ROLES.some((role) => role.slug === slug) || slug === 'owner') {
      throw new BadRequestException(`"${name}" is a built-in role name. Choose a different one.`);
    }

    if (!slug) throw new BadRequestException('Give the role a name using letters or numbers.');

    const existing = await this.roleRepository.findOne({ where: { profileId, slug } });
    if (existing) throw new BadRequestException(`A role called "${name}" already exists on this profile.`);

    const role = await this.roleRepository.save(
      this.roleRepository.create({
        profileId,
        slug,
        name,
        description: input.description?.trim() || null,
        isSystem: false,
        permissions: filterKnownProfilePermissions(input.permissions),
      }),
    );

    await this.logAudit(userId, profileId, context, 'create_profile_role', {
      roleId: role.id,
      name,
      permissions: role.permissions,
    });

    return role;
  }

  /**
   * Updates what a role grants.
   *
   * A built-in role is stored on first edit rather than seeded up front, so a profile that
   * never customises anything carries no rows at all and keeps following the code defaults
   * as those change.
   */
  async updateRole(
    userId: string,
    profileId: string,
    roleSlug: string,
    input: { name?: string; description?: string; permissions: string[] },
    context: { ipAddress: string | null; userAgent: string | null; userEmail: string | null },
  ) {
    await this.require(userId, profileId, 'circle.edit');

    if (roleSlug === 'owner') {
      // Ownership is not a role. Allowing it to be edited is how an owner locks themselves
      // out of their own relative's records with no way back.
      throw new BadRequestException('The owner always has full access and cannot be changed.');
    }

    const permissions = filterKnownProfilePermissions(input.permissions);
    const systemDefinition = SYSTEM_PROFILE_ROLES.find((role) => role.slug === roleSlug);

    let role = await this.roleRepository.findOne({ where: { profileId, slug: roleSlug } });

    if (!role && systemDefinition) {
      role = this.roleRepository.create({
        profileId,
        slug: roleSlug,
        name: systemDefinition.name,
        description: systemDefinition.description,
        isSystem: true,
      });
    } else if (!role) {
      throw new NotFoundException('That role does not exist on this profile.');
    }

    role.permissions = permissions;
    if (input.name?.trim() && !role.isSystem) role.name = input.name.trim();
    if (input.description !== undefined && !role.isSystem) role.description = input.description.trim() || null;

    const saved = await this.roleRepository.save(role);

    await this.logAudit(userId, profileId, context, 'update_profile_role', {
      roleId: saved.id,
      slug: saved.slug,
      permissions: saved.permissions,
    });

    return saved;
  }

  /**
   * Removes a custom role, or resets a built-in one to the permissions that ship in code.
   *
   * Members holding a deleted custom role fall back to their legacy enum rather than losing
   * access outright: deleting a role should change what someone can do, not quietly remove
   * them from the care circle.
   */
  async deleteRole(
    userId: string,
    profileId: string,
    roleSlug: string,
    context: { ipAddress: string | null; userAgent: string | null; userEmail: string | null },
  ) {
    await this.require(userId, profileId, 'circle.edit');

    if (roleSlug === 'owner') {
      throw new BadRequestException('The owner always has full access and cannot be changed.');
    }

    const role = await this.roleRepository.findOne({ where: { profileId, slug: roleSlug } });

    if (!role) {
      // A built-in role with no override row is already at its defaults, so asking for a
      // reset is satisfied rather than an error.
      if (SYSTEM_PROFILE_ROLES.some((candidate) => candidate.slug === roleSlug)) {
        return { message: 'Role reset to its default permissions.', membersAffected: 0 };
      }
      throw new NotFoundException('That role does not exist on this profile.');
    }

    const assigned = await this.memberRepository.count({ where: { profileId, roleId: role.id } });

    await this.roleRepository.delete({ id: role.id });

    await this.logAudit(userId, profileId, context, role.isSystem ? 'reset_profile_role' : 'delete_profile_role', {
      roleId: role.id,
      slug: role.slug,
      membersAffected: assigned,
    });

    return {
      message: role.isSystem ? 'Role reset to its default permissions.' : 'Role deleted.',
      membersAffected: assigned,
    };
  }

  private async logAudit(
    userId: string,
    profileId: string,
    context: { ipAddress: string | null; userAgent: string | null; userEmail: string | null },
    action: string,
    metadata: Record<string, unknown>,
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId,
        userEmail: context.userEmail,
        userName: context.userEmail,
        action,
        resourceType: 'profile_role',
        resourceId: (metadata.roleId as string) ?? null,
        profileId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata,
      }),
    );
  }
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
