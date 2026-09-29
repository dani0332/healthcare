import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { PasswordService } from '../auth/services/password.service';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { AdminSessionService } from '../admin-auth/services/admin-session.service';
import { AdminRbacService } from './admin-rbac.service';
import { AdminRolesService } from './admin-roles.service';
import { AdminUsersService } from './admin-users.service';
import { SUPER_ADMIN_ROLE_SLUG } from './admin-permissions';
import { AdminRolePermissionEntity } from './entities/admin-role-permission.entity';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserRoleEntity } from './entities/admin-user-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

/**
 * Regression cover for the lockout reported from staging: a Super Admin changed roles in the
 * console, was signed out mid-action, and on signing back in landed on a screen that never
 * resolved.
 *
 * Two separate defects produced that, and both are pinned here:
 *
 *   1. Any role change bumped the target's `credentialsUpdatedAt`, which invalidates the
 *      refresh token as well as the access token. Applied to your own account, that is a
 *      guaranteed hard sign-out — and nothing stopped you editing your own account.
 *   2. Editing the permissions of a role you hold could strip your own access, including
 *      `roles.write`, with no way back short of a database console.
 */

const SUPER_ADMIN_ROLE = { id: 'role-super', slug: SUPER_ADMIN_ROLE_SLUG, name: 'Super Admin' };
const SUPPORT_ROLE = { id: 'role-support', slug: 'support-admin', name: 'Support Admin' };

function context(adminUserId: string): AdminAuditContext {
  return {
    adminUserId,
    adminEmail: 'actor@example.com',
    adminFullName: 'Actor',
    ipAddress: null,
    userAgent: null,
  };
}

function buildAdmin(id: string, roles: { id: string; slug: string; name: string }[]) {
  return {
    id,
    email: `${id}@example.com`,
    fullName: 'Admin',
    isActive: true,
    mustChangePassword: false,
    credentialsUpdatedAt: new Date('2026-01-01T00:00:00.000Z'),
    roleAssignments: roles.map((role) => ({ roleId: role.id, role: { ...role, permissions: [] } })),
    lockedUntil: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    lastLoginAt: null,
    mfaEnabled: true,
  } as unknown as AdminUserEntity;
}

describe('Admin self-edit protection', () => {
  describe('AdminUsersService.update', () => {
    let service: AdminUsersService;
    let adminUserRepository: { save: jest.Mock; createQueryBuilder: jest.Mock; count: jest.Mock; findOne: jest.Mock; softDelete: jest.Mock };
    let roleRepository: { find: jest.Mock };
    let rbacService: { findActiveById: jest.Mock; countActiveSuperAdmins: jest.Mock };
    let transaction: jest.Mock;

    /** The admin the service will load for the id under edit. */
    let target: AdminUserEntity;

    beforeEach(async () => {
      target = buildAdmin('admin-self', [SUPER_ADMIN_ROLE]);

      adminUserRepository = {
        save: jest.fn(async (value) => value),
        createQueryBuilder: jest.fn(),
        count: jest.fn().mockResolvedValue(1),
        findOne: jest.fn(),
        softDelete: jest.fn(),
      };
      // Honours the `In(roleIds)` filter — `resolveRoles` compares the row count against the
      // requested count, so a mock that always returns every role fails its own validation.
      roleRepository = {
        find: jest.fn(async (options?: { where?: { id?: { value?: string[] } } }) => {
          const requested = options?.where?.id?.value;
          const all = [SUPER_ADMIN_ROLE, SUPPORT_ROLE];
          return requested ? all.filter((role) => requested.includes(role.id)) : all;
        }),
      };
      rbacService = {
        findActiveById: jest.fn(async () => target),
        countActiveSuperAdmins: jest.fn().mockResolvedValue(1),
      };
      transaction = jest.fn(async (callback: (m: unknown) => Promise<unknown>) =>
        callback({ delete: jest.fn(), save: jest.fn(), create: jest.fn((_e, v) => v) }),
      );

      const moduleRef = await Test.createTestingModule({
        providers: [
          AdminUsersService,
          { provide: getRepositoryToken(AdminUserEntity), useValue: adminUserRepository },
          { provide: getRepositoryToken(AdminRoleEntity), useValue: roleRepository },
          { provide: getRepositoryToken(AdminUserRoleEntity), useValue: { count: jest.fn() } },
          { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
          { provide: PasswordService, useValue: { hash: jest.fn() } },
          { provide: AdminRbacService, useValue: rbacService },
          { provide: AdminSessionService, useValue: { revokeAllSessions: jest.fn() } },
          { provide: DataSource, useValue: { transaction } },
        ],
      }).compile();

      service = moduleRef.get(AdminUsersService);
    });

    it('refuses to change the acting admin’s own roles', async () => {
      await expect(
        service.update('admin-self', { roleIds: [SUPER_ADMIN_ROLE.id, SUPPORT_ROLE.id] }, context('admin-self')),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(transaction).not.toHaveBeenCalled();
    });

    it('allows a no-op submission of your own unchanged roles', async () => {
      // Saving the edit form without touching the role chips must not be treated as an
      // attempt to self-escalate.
      await expect(
        service.update('admin-self', { roleIds: [SUPER_ADMIN_ROLE.id] }, context('admin-self')),
      ).resolves.toBeDefined();

      expect(transaction).not.toHaveBeenCalled();
    });

    it('does not invalidate the target’s session when their roles change', async () => {
      target = buildAdmin('admin-other', [SUPPORT_ROLE]);
      const before = target.credentialsUpdatedAt;

      await service.update('admin-other', { roleIds: [SUPER_ADMIN_ROLE.id] }, context('admin-actor'));

      expect(transaction).toHaveBeenCalled();
      // Permissions resolve per request, so the change is already live. Bumping this would
      // additionally kill their refresh token and bounce them to the login screen.
      expect(target.credentialsUpdatedAt).toBe(before);
    });

    it('still ends sessions when an account is disabled', async () => {
      target = buildAdmin('admin-other', [SUPPORT_ROLE]);
      const before = target.credentialsUpdatedAt;

      await service.update('admin-other', { isActive: false }, context('admin-actor'));

      // Deactivation is a genuine revocation, unlike a role change, so it must still bite.
      expect(target.credentialsUpdatedAt).not.toBe(before);
    });
  });

  describe('AdminRolesService.update', () => {
    let service: AdminRolesService;
    let roleRepository: { findOne: jest.Mock; save: jest.Mock; find: jest.Mock; delete: jest.Mock };
    let assignmentRepository: { count: jest.Mock; createQueryBuilder: jest.Mock };
    let transaction: jest.Mock;

    beforeEach(async () => {
      roleRepository = {
        findOne: jest.fn(async () => ({ ...SUPPORT_ROLE, isSystem: true, description: null, permissions: [] })),
        save: jest.fn(async (value) => value),
        find: jest.fn(async () => []),
        delete: jest.fn(),
      };
      assignmentRepository = {
        count: jest.fn().mockResolvedValue(0),
        createQueryBuilder: jest.fn(),
      };
      transaction = jest.fn();

      const moduleRef = await Test.createTestingModule({
        providers: [
          AdminRolesService,
          { provide: getRepositoryToken(AdminRoleEntity), useValue: roleRepository },
          { provide: getRepositoryToken(AdminUserRoleEntity), useValue: assignmentRepository },
          { provide: getRepositoryToken(AdminRolePermissionEntity), useValue: { delete: jest.fn(), save: jest.fn() } },
          { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
          { provide: DataSource, useValue: { transaction } },
        ],
      }).compile();

      service = moduleRef.get(AdminRolesService);
    });

    it('refuses to change the permissions of a role the acting admin holds', async () => {
      assignmentRepository.count.mockResolvedValue(1);

      await expect(
        service.update(SUPPORT_ROLE.id, { permissions: ['users.read'] }, context('admin-actor')),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(transaction).not.toHaveBeenCalled();
    });

    it('allows renaming a role the acting admin holds', async () => {
      assignmentRepository.count.mockResolvedValue(1);

      // Only the permission set is frozen — the display name carries no authority.
      await expect(service.update(SUPPORT_ROLE.id, { name: 'Support' }, context('admin-actor'))).resolves.toBeDefined();
      expect(roleRepository.save).toHaveBeenCalled();
    });

    it('allows changing the permissions of a role the acting admin does not hold', async () => {
      assignmentRepository.count.mockResolvedValue(0);

      await expect(
        service.update(SUPPORT_ROLE.id, { permissions: ['users.read'] }, context('admin-actor')),
      ).resolves.toBeDefined();
      expect(transaction).toHaveBeenCalled();
    });
  });
});
