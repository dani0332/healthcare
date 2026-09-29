import {
  ADMIN_PERMISSIONS,
  ADMIN_PERMISSION_GROUPS,
  ADMIN_ROLE_PRESETS,
  SUPER_ADMIN_ROLE_SLUG,
  filterKnownPermissions,
  isKnownAdminPermission,
} from './admin-permissions';

describe('admin permission catalog', () => {
  it('has no duplicate permission keys across groups', () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];

    for (const group of ADMIN_PERMISSION_GROUPS) {
      for (const permission of group.permissions) {
        if (seen.has(permission.key)) {
          duplicates.push(permission.key);
        }
        seen.add(permission.key);
      }
    }

    expect(duplicates).toEqual([]);
  });

  it('gives every permission a human label and description for the role editor', () => {
    for (const group of ADMIN_PERMISSION_GROUPS) {
      for (const permission of group.permissions) {
        expect(permission.label.length).toBeGreaterThan(0);
        expect(permission.description.length).toBeGreaterThan(0);
      }
    }
  });

  it('recognises every catalogued key and rejects anything else', () => {
    for (const permission of ADMIN_PERMISSIONS) {
      expect(isKnownAdminPermission(permission)).toBe(true);
    }

    expect(isKnownAdminPermission('users.everything')).toBe(false);
    expect(isKnownAdminPermission('')).toBe(false);
  });

  it('drops unknown keys rather than throwing, so a stale stored role still resolves', () => {
    expect(filterKnownPermissions(['users.read', 'permission.that.was.removed'])).toEqual(['users.read']);
  });

  it('de-duplicates while filtering', () => {
    expect(filterKnownPermissions(['users.read', 'users.read', 'audit.read'])).toEqual(['users.read', 'audit.read']);
  });
});

describe('seeded role presets', () => {
  it('only reference permissions that exist in the catalog', () => {
    for (const preset of ADMIN_ROLE_PRESETS) {
      const unknown = preset.permissions.filter((permission) => !isKnownAdminPermission(permission));
      expect({ role: preset.slug, unknown }).toEqual({ role: preset.slug, unknown: [] });
    }
  });

  it('have unique slugs', () => {
    const slugs = ADMIN_ROLE_PRESETS.map((preset) => preset.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('give Super Admin every permission, so the console can never become unmanageable', () => {
    const superAdmin = ADMIN_ROLE_PRESETS.find((preset) => preset.slug === SUPER_ADMIN_ROLE_SLUG);

    expect(superAdmin).toBeDefined();
    expect([...(superAdmin?.permissions ?? [])].sort()).toEqual([...ADMIN_PERMISSIONS].sort());
  });

  it('withhold admin and role management from every non-super role', () => {
    const escalationKeys = ['admins.write', 'admins.delete', 'admins.security', 'roles.write', 'roles.delete'];

    for (const preset of ADMIN_ROLE_PRESETS.filter((role) => role.slug !== SUPER_ADMIN_ROLE_SLUG)) {
      const held = preset.permissions.filter((permission) => escalationKeys.includes(permission));
      expect({ role: preset.slug, held }).toEqual({ role: preset.slug, held: [] });
    }
  });

  it('withhold clinical threshold editing from every non-super role', () => {
    for (const preset of ADMIN_ROLE_PRESETS.filter((role) => role.slug !== SUPER_ADMIN_ROLE_SLUG)) {
      expect(preset.permissions).not.toContain('settings.clinical');
    }
  });

  it('marks all seeded roles as system roles so none can be deleted from the UI', () => {
    for (const preset of ADMIN_ROLE_PRESETS) {
      expect(preset.isSystem).toBe(true);
    }
  });
});
