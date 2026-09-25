import { SetMetadata } from '@nestjs/common';
import { AdminPermission } from '../../modules/admin-access/admin-permissions';

export const ADMIN_PERMISSIONS_METADATA = 'admin:required-permissions';
export const ADMIN_PERMISSIONS_MODE_METADATA = 'admin:required-permissions-mode';
export const ADMIN_ALLOW_PENDING_PASSWORD_CHANGE = 'admin:allow-pending-password-change';

/**
 * Declares which admin permissions an endpoint needs. Enforced by `AdminPermissionsGuard`,
 * which must be listed after the admin auth guard:
 *
 * ```ts
 * @UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
 * @RequirePermissions('users.read')
 * ```
 *
 * Several keys mean "all of them". For "any of them", use `@RequireAnyPermission(...)`.
 * Gate on permission keys, never on role names — roles are user-editable data, so a guard
 * that checks a role name silently stops matching the moment someone renames it.
 */
export const RequirePermissions = (...permissions: AdminPermission[]) =>
  SetMetadata(ADMIN_PERMISSIONS_METADATA, permissions);

export const RequireAnyPermission = (...permissions: AdminPermission[]) => {
  const decorators = [
    SetMetadata(ADMIN_PERMISSIONS_METADATA, permissions),
    SetMetadata(ADMIN_PERMISSIONS_MODE_METADATA, 'any' as const),
  ];

  return (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    for (const decorate of decorators) {
      if (descriptor) {
        decorate(target, key as string, descriptor);
      } else {
        decorate(target as never);
      }
    }
  };
};

/**
 * Lets an endpoint stay reachable while the admin still owes a password change. Only the
 * change-password and sign-out routes should carry this.
 */
export const AllowsPendingPasswordChange = () => SetMetadata(ADMIN_ALLOW_PENDING_PASSWORD_CHANGE, true);
