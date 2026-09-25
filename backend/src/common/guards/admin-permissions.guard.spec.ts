import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminSessionUser } from '../../modules/admin-auth/admin-auth.types';
import { AdminPermission } from '../../modules/admin-access/admin-permissions';
import {
  ADMIN_ALLOW_PENDING_PASSWORD_CHANGE,
  ADMIN_PERMISSIONS_METADATA,
  ADMIN_PERMISSIONS_MODE_METADATA,
} from '../decorators/roles.decorator';
import { AdminPermissionsGuard } from './roles.guard';

function buildAdmin(overrides: Partial<AdminSessionUser> = {}): AdminSessionUser {
  return {
    id: 'admin-1',
    email: 'admin@example.com',
    fullName: 'Admin One',
    isActive: true,
    mfaEnabled: true,
    mustChangePassword: false,
    permissions: ['users.read'],
    roles: [{ id: 'role-1', slug: 'support-admin', name: 'Support Admin' }],
    isSuperAdmin: false,
    credentialsUpdatedAt: new Date(),
    sessionId: 'session-1',
    tokenId: 'token-1',
    ...overrides,
  };
}

function buildContext(admin: AdminSessionUser | undefined): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => ({ user: admin }) }),
  } as unknown as ExecutionContext;
}

/**
 * Builds a Reflector that answers exactly like the real one for a route carrying the given
 * metadata, so these tests exercise the guard's decision logic rather than Nest's plumbing.
 */
function buildReflector(metadata: {
  required?: AdminPermission[];
  mode?: 'any';
  allowPendingPasswordChange?: boolean;
}) {
  return {
    getAllAndOverride: (key: string) => {
      if (key === ADMIN_PERMISSIONS_METADATA) return metadata.required;
      if (key === ADMIN_PERMISSIONS_MODE_METADATA) return metadata.mode;
      if (key === ADMIN_ALLOW_PENDING_PASSWORD_CHANGE) return metadata.allowPendingPasswordChange;
      return undefined;
    },
  } as unknown as Reflector;
}

describe('AdminPermissionsGuard', () => {
  it('denies a route that declares no permissions, so a forgotten decorator fails closed', () => {
    const guard = new AdminPermissionsGuard(buildReflector({}));

    expect(() => guard.canActivate(buildContext(buildAdmin()))).toThrow(ForbiddenException);
  });

  it('denies a route that declares an empty permission list', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: [] }));

    expect(() => guard.canActivate(buildContext(buildAdmin()))).toThrow(ForbiddenException);
  });

  it('rejects an unauthenticated request', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.read'] }));

    expect(() => guard.canActivate(buildContext(undefined))).toThrow(UnauthorizedException);
  });

  it('allows when the admin holds the required permission', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.read'] }));

    expect(guard.canActivate(buildContext(buildAdmin()))).toBe(true);
  });

  it('denies when the admin is missing the required permission', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.delete'] }));

    expect(() => guard.canActivate(buildContext(buildAdmin()))).toThrow(/users\.delete/);
  });

  it('requires every permission by default', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.read', 'users.delete'] }));

    expect(() => guard.canActivate(buildContext(buildAdmin()))).toThrow(ForbiddenException);
  });

  it('requires only one permission in "any" mode', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.read', 'users.delete'], mode: 'any' }));

    expect(guard.canActivate(buildContext(buildAdmin()))).toBe(true);
  });

  it('denies a disabled admin even when the permission is held', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.read'] }));

    expect(() => guard.canActivate(buildContext(buildAdmin({ isActive: false })))).toThrow(/disabled/i);
  });

  it('blocks an admin who still owes a password change', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.read'] }));

    expect(() => guard.canActivate(buildContext(buildAdmin({ mustChangePassword: true })))).toThrow(/new password/i);
  });

  it('lets an opted-in route through while a password change is pending', () => {
    const guard = new AdminPermissionsGuard(
      buildReflector({ required: ['users.read'], allowPendingPasswordChange: true }),
    );

    expect(guard.canActivate(buildContext(buildAdmin({ mustChangePassword: true })))).toBe(true);
  });

  it('ignores permissions the admin does not actually hold even if they look similar', () => {
    const guard = new AdminPermissionsGuard(buildReflector({ required: ['users.write'] }));

    expect(() => guard.canActivate(buildContext(buildAdmin({ permissions: ['users.read'] })))).toThrow(ForbiddenException);
  });
});
