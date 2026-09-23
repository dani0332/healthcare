import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminSessionUser } from '../../modules/admin-auth/admin-auth.types';
import { AdminPermission } from '../../modules/admin-access/admin-permissions';
import {
  ADMIN_ALLOW_PENDING_PASSWORD_CHANGE,
  ADMIN_PERMISSIONS_METADATA,
  ADMIN_PERMISSIONS_MODE_METADATA,
} from '../decorators/roles.decorator';

/**
 * Enforces `@RequirePermissions` / `@RequireAnyPermission` against the permissions resolved
 * by `AdminJwtStrategy`.
 *
 * ## Deny by default
 *
 * An admin endpoint carrying **no** permission metadata is refused rather than allowed.
 * Forgetting the decorator on a new route then fails loudly in development instead of
 * shipping an unguarded admin endpoint — which is exactly how the hand-rolled
 * `requireAdmin()` checks this replaces could go wrong one method at a time.
 *
 * Needs only `Reflector`, so any module can apply it without importing the admin modules.
 */
@Injectable()
export class AdminPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const handler = context.getHandler();
    const controller = context.getClass();

    const required = this.reflector.getAllAndOverride<AdminPermission[] | undefined>(ADMIN_PERMISSIONS_METADATA, [
      handler,
      controller,
    ]);

    if (!required || required.length === 0) {
      throw new ForbiddenException(
        'This admin endpoint declares no required permissions. Add @RequirePermissions(...) before exposing it.',
      );
    }

    const request = context.switchToHttp().getRequest();
    const admin = request.user as AdminSessionUser | undefined;

    if (!admin) {
      throw new UnauthorizedException('Admin authentication is required.');
    }

    if (!admin.isActive) {
      throw new ForbiddenException('This admin account is disabled.');
    }

    const allowsPendingPasswordChange =
      this.reflector.getAllAndOverride<boolean | undefined>(ADMIN_ALLOW_PENDING_PASSWORD_CHANGE, [handler, controller]) ?? false;

    if (admin.mustChangePassword && !allowsPendingPasswordChange) {
      throw new ForbiddenException('Set a new password before using the admin console.');
    }

    const mode = this.reflector.getAllAndOverride<'any' | undefined>(ADMIN_PERMISSIONS_MODE_METADATA, [handler, controller]);
    const granted = new Set<string>(admin.permissions);

    const satisfied =
      mode === 'any'
        ? required.some((permission) => granted.has(permission))
        : required.every((permission) => granted.has(permission));

    if (!satisfied) {
      const missing = required.filter((permission) => !granted.has(permission));
      throw new ForbiddenException(
        `You do not have permission to do this. Missing: ${(mode === 'any' ? required : missing).join(', ')}.`,
      );
    }

    return true;
  }
}
