import { AdminPermission, filterKnownPermissions } from './admin-permissions';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

export type AdminUserResponse = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  isLockedOut: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: { id: string; slug: string; name: string }[];
  permissions: AdminPermission[];
  isSuperAdmin: boolean;
};

export type AdminRoleResponse = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isEditable: boolean;
  permissions: AdminPermission[];
  assignedAdminCount: number;
};

export function mapAdminUser(admin: AdminUserEntity, superAdminSlug: string): AdminUserResponse {
  const assignments = admin.roleAssignments ?? [];
  const roles = assignments
    .filter((assignment) => Boolean(assignment.role))
    .map((assignment) => ({ id: assignment.role.id, slug: assignment.role.slug, name: assignment.role.name }));

  const permissions = filterKnownPermissions(
    assignments.flatMap((assignment) => (assignment.role?.permissions ?? []).map((permission) => permission.permissionKey)),
  );

  return {
    id: admin.id,
    email: admin.email,
    fullName: admin.fullName,
    isActive: admin.isActive,
    mfaEnabled: admin.mfaEnabled,
    mustChangePassword: admin.mustChangePassword,
    isLockedOut: Boolean(admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()),
    lastLoginAt: admin.lastLoginAt?.toISOString() ?? null,
    createdAt: admin.createdAt.toISOString(),
    roles,
    permissions,
    isSuperAdmin: roles.some((role) => role.slug === superAdminSlug),
  };
}

export function mapAdminRole(role: AdminRoleEntity, superAdminSlug: string, assignedAdminCount: number): AdminRoleResponse {
  return {
    id: role.id,
    slug: role.slug,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    // Super Admin is intentionally frozen: it is the recovery path back into RBAC.
    isEditable: role.slug !== superAdminSlug,
    permissions: filterKnownPermissions((role.permissions ?? []).map((permission) => permission.permissionKey)),
    assignedAdminCount,
  };
}
