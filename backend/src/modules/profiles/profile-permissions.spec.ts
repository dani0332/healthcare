import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { ProfileRoleEntity } from './entities/profile-role.entity';
import { ProfilePermissionsService } from './profile-permissions.service';
import {
  closestLegacyRole,
  filterKnownProfilePermissions,
  grantsCircleManagement,
  grantsRecordWrite,
  PROFILE_PERMISSIONS,
  permissionsForSystemRole,
  SYSTEM_PROFILE_ROLES,
} from './profile-permissions';
import { pickMemberRole } from './profile-role.resolver';

const PROFILE_ID = 'profile-1';

function roleRow(overrides: Partial<ProfileRoleEntity> = {}): ProfileRoleEntity {
  return {
    id: 'role-1',
    profileId: PROFILE_ID,
    slug: 'weekend-carer',
    name: 'Weekend carer',
    description: null,
    isSystem: false,
    permissions: ['medications.view', 'medications.add'],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as ProfileRoleEntity;
}

function createService(options: {
  profile?: { id: string; ownerId: string } | null;
  member?: Record<string, unknown> | null;
  roles?: ProfileRoleEntity[];
} = {}) {
  const roles = options.roles ?? [];
  const profileRepository = {
    findOne: jest.fn(async () => options.profile ?? { id: PROFILE_ID, ownerId: 'owner-1' }),
  };
  const memberRepository = {
    findOne: jest.fn(async () => options.member ?? null),
    count: jest.fn(async () => 0),
  };
  const roleRepository = {
    find: jest.fn(async () => roles),
    findOne: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      roles.find((role) =>
        Object.entries(where).every(([key, value]) => (role as unknown as Record<string, unknown>)[key] === value),
      ) ?? null,
    ),
    create: jest.fn((value) => ({ ...roleRow(), ...value })),
    save: jest.fn(async (value) => ({ ...value, id: value.id ?? 'saved-role' })),
    delete: jest.fn(async () => ({ affected: 1 })),
  };
  const auditLogRepository = {
    create: jest.fn((entry) => entry),
    save: jest.fn(async (entry) => entry),
  };

  const service = new ProfilePermissionsService(
    profileRepository as never,
    memberRepository as never,
    roleRepository as never,
    auditLogRepository as never,
  );

  return { service, profileRepository, memberRepository, roleRepository, auditLogRepository };
}

const auditContext = { ipAddress: '203.0.113.5', userAgent: 'jest', userEmail: 'owner@example.com' };

describe('profile permission vocabulary', () => {
  it('drops permission keys that are no longer in the vocabulary', () => {
    expect(filterKnownProfilePermissions(['medications.view', 'telepathy.read'])).toEqual(['medications.view']);
  });

  it('never offers an action a module does not perform', () => {
    // The dashboard is read-only, so a matrix offering "add dashboard" would be a tick box
    // the owner believes and no endpoint honours.
    expect(PROFILE_PERMISSIONS).toContain('dashboard.view');
    expect(PROFILE_PERMISSIONS).not.toContain('dashboard.add');
  });

  it('does not count sending a message as changing the care record', () => {
    // A viewer has always been able to message the care team while changing nothing. If
    // `messages.add` counted, every viewer would pass the coarse write gate that guards
    // profile edits.
    const viewer = permissionsForSystemRole('viewer');

    expect(viewer).toContain('messages.add');
    expect(viewer.filter((permission) => permission !== 'messages.add').every((p) => p.endsWith('.view'))).toBe(true);
    expect(grantsRecordWrite(viewer)).toBe(false);
    expect(grantsCircleManagement(viewer)).toBe(false);
  });

  it('does not offer a permission for anything that is not scoped to one profile', () => {
    // The audit log and the data export are account-scoped endpoints, so a per-profile tick
    // box for either would mean nothing.
    const modules = new Set(PROFILE_PERMISSIONS.map((permission) => permission.split('.')[0]));

    expect(modules.has('audit')).toBe(false);
    expect(modules.has('export')).toBe(false);
  });

  it('offers Send and nothing else for messages', () => {
    // A conversation belongs to the two people in it, so there is no per-profile read to
    // gate and no deletion of somebody else's message to describe.
    const messagePermissions = PROFILE_PERMISSIONS.filter((permission) => permission.startsWith('messages.'));

    expect(messagePermissions).toEqual(['messages.add']);
  });

  it('lets every built-in role except the viewer change the care record', () => {
    expect(SYSTEM_PROFILE_ROLES.filter((role) => grantsRecordWrite(role.permissions)).map((role) => role.slug)).toEqual([
      'admin',
      'editor',
      'caregiver',
    ]);
  });

  it('keeps managing who has access to the admin role alone', () => {
    expect(SYSTEM_PROFILE_ROLES.filter((role) => grantsCircleManagement(role.permissions)).map((role) => role.slug)).toEqual([
      'admin',
    ]);
  });

  it('keeps the built-in roles ordered from most to least access', () => {
    const [admin, editor, caregiver, viewer] = SYSTEM_PROFILE_ROLES.map((role) => role.permissions.length);

    expect(admin).toBeGreaterThan(editor);
    expect(editor).toBeGreaterThan(caregiver);
    expect(caregiver).toBeGreaterThan(viewer);
  });

  it('maps a custom role back to the closest legacy enum', () => {
    expect(closestLegacyRole(['circle.add', 'circle.view'])).toBe('admin');
    expect(closestLegacyRole(['profile.edit', 'profile.view'])).toBe('editor');
    expect(closestLegacyRole(['vitals.add'])).toBe('caregiver');
    expect(closestLegacyRole(['vitals.view'])).toBe('viewer');
  });
});

describe('member role resolution order', () => {
  it('uses the assigned role row first', () => {
    const resolved = pickMemberRole([roleRow()], PROFILE_ID, { role: 'viewer', roleId: 'role-1' });

    expect(resolved.slug).toBe('weekend-carer');
    expect(resolved.permissions).toEqual(['medications.view', 'medications.add']);
  });

  it("falls back to the profile's override of the built-in role the member's enum names", () => {
    // The case that is easy to miss: nobody invited before roles existed carries a role_id,
    // so without this an owner editing Editor changes nothing for their existing editors.
    const override = roleRow({ id: 'role-2', slug: 'editor', isSystem: true, permissions: ['vitals.view'] });

    const resolved = pickMemberRole([override], PROFILE_ID, { role: 'editor', roleId: null });

    expect(resolved.permissions).toEqual(['vitals.view']);
    expect(resolved.roleId).toBe('role-2');
  });

  it('ignores another profile\'s override of the same built-in role', () => {
    const otherProfile = roleRow({ id: 'role-3', profileId: 'profile-2', slug: 'editor', isSystem: true, permissions: [] });

    const resolved = pickMemberRole([otherProfile], PROFILE_ID, { role: 'editor', roleId: null });

    expect(resolved.permissions).toEqual(permissionsForSystemRole('editor'));
  });

  it('falls back to the enum when the assigned row has been deleted under them', () => {
    const resolved = pickMemberRole([], PROFILE_ID, { role: 'caregiver', roleId: 'gone' });

    expect(resolved.permissions).toEqual(permissionsForSystemRole('caregiver'));
  });

  it('grants nothing for an enum that matches no built-in role', () => {
    expect(pickMemberRole([], PROFILE_ID, { role: 'something-else', roleId: null }).permissions).toEqual([]);
  });
});

describe('ProfilePermissionsService access', () => {
  it('gives the owner everything, with no role lookup at all', async () => {
    const { service, roleRepository } = createService();

    const access = await service.resolve('owner-1', PROFILE_ID);

    expect(access.isOwner).toBe(true);
    expect(access.roleSlug).toBe('owner');
    expect(access.permissions.size).toBe(PROFILE_PERMISSIONS.length);
    expect(roleRepository.find).not.toHaveBeenCalled();
    expect(roleRepository.findOne).not.toHaveBeenCalled();
  });

  it('gives somebody who is not on the care circle nothing', async () => {
    const { service } = createService({ member: null });

    const access = await service.resolve('stranger-1', PROFILE_ID);

    expect(access.permissions.size).toBe(0);
    expect(access.canEdit).toBe(false);
    expect(access.roleSlug).toBeNull();
  });

  it('does not treat a pending invitation as access', async () => {
    const { service, memberRepository } = createService({ member: null });

    await service.resolve('invited-1', PROFILE_ID);

    expect(memberRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: CircleMemberStatus.ACTIVE, inviteAccepted: true }),
      }),
    );
  });

  it("applies the profile's override to a member who carries only the legacy enum", async () => {
    const { service } = createService({
      member: { id: 'member-1', role: 'viewer', roleId: null },
      roles: [roleRow({ id: 'role-9', slug: 'viewer', isSystem: true, permissions: ['vitals.view', 'vitals.add'] })],
    });

    const access = await service.resolve('viewer-1', PROFILE_ID);

    expect([...access.permissions]).toEqual(['vitals.view', 'vitals.add']);
    expect(access.canEdit).toBe(true);
  });

  it('refuses a permission the role does not grant, without naming the key', async () => {
    const { service } = createService({ member: { id: 'member-1', role: 'viewer', roleId: null } });

    await expect(service.require('viewer-1', PROFILE_ID, 'bills.view')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.require('viewer-1', PROFILE_ID, 'bills.view')).rejects.toThrow(
      'Your access to this care profile does not allow that.',
    );
  });
});

describe('ProfilePermissionsService role management', () => {
  it('refuses to edit the owner role', async () => {
    const { service } = createService();

    await expect(service.updateRole('owner-1', PROFILE_ID, 'owner', { permissions: [] }, auditContext)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("stores an edited built-in role against the profile, never globally", async () => {
    // A family changing what Editor means on their own profile must not change it for every
    // other family on the platform.
    const { service, roleRepository } = createService();

    await service.updateRole('owner-1', PROFILE_ID, 'editor', { permissions: ['vitals.view'] }, auditContext);

    expect(roleRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: PROFILE_ID, slug: 'editor', isSystem: true, permissions: ['vitals.view'] }),
    );
  });

  it('drops unknown permission keys on save rather than rejecting the whole role', async () => {
    const { service, roleRepository } = createService();

    await service.updateRole('owner-1', PROFILE_ID, 'editor', { permissions: ['vitals.view', 'telepathy.read'] }, auditContext);

    expect(roleRepository.save).toHaveBeenCalledWith(expect.objectContaining({ permissions: ['vitals.view'] }));
  });

  it('refuses a custom role named after a built-in one', async () => {
    const { service } = createService();

    await expect(
      service.createRole('owner-1', PROFILE_ID, { name: 'Editor', permissions: [] }, auditContext),
    ).rejects.toThrow('"Editor" is a built-in role name. Choose a different one.');
  });

  it('refuses a role name with nothing sluggable in it', async () => {
    const { service } = createService();

    await expect(
      service.createRole('owner-1', PROFILE_ID, { name: '!!!', permissions: [] }, auditContext),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('treats deleting an uncustomised built-in role as a reset that has already happened', async () => {
    const { service, roleRepository } = createService();

    await expect(service.deleteRole('owner-1', PROFILE_ID, 'editor', auditContext)).resolves.toEqual({
      message: 'Role reset to its default permissions.',
      membersAffected: 0,
    });
    expect(roleRepository.delete).not.toHaveBeenCalled();
  });

  it('reports how many members a deleted custom role affected', async () => {
    const { service, memberRepository } = createService({ roles: [roleRow()] });
    memberRepository.count.mockResolvedValue(2);

    await expect(service.deleteRole('owner-1', PROFILE_ID, 'weekend-carer', auditContext)).resolves.toEqual({
      message: 'Role deleted.',
      membersAffected: 2,
    });
  });
});

describe('ProfilePermissionsService.resolveAssignableRole', () => {
  it('stores a built-in role as the enum alone, so later edits to it still apply', async () => {
    const { service } = createService();

    await expect(service.resolveAssignableRole(PROFILE_ID, 'editor')).resolves.toEqual({
      roleId: null,
      legacyRole: 'editor',
    });
  });

  it('stores a custom role as a row plus the closest enum', async () => {
    const { service } = createService({ roles: [roleRow({ permissions: ['circle.add', 'circle.view'] })] });

    await expect(service.resolveAssignableRole(PROFILE_ID, 'Weekend-Carer')).resolves.toEqual({
      roleId: 'role-1',
      legacyRole: 'admin',
    });
  });

  it('refuses a role that belongs to no profile', async () => {
    const { service } = createService();

    await expect(service.resolveAssignableRole(PROFILE_ID, 'weekend-carer')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses to hand ownership to a care circle member', async () => {
    const { service } = createService();

    await expect(service.resolveAssignableRole(PROFILE_ID, 'owner')).rejects.toThrow(
      'Ownership cannot be granted to a care circle member.',
    );
  });
});
