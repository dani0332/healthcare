/**
 * The admin permission vocabulary.
 *
 * Permissions are **code-owned constants**; roles are **database rows**. A Super Admin
 * composes roles out of the keys below, but cannot invent a key — an unknown string in
 * `admin_role_permissions` resolves to nothing and grants nothing. That split is what keeps
 * a typo in the admin UI from creating a permission no guard ever checks.
 *
 * Adding a permission means: add the key here, ship a migration granting it to the roles
 * that should have it, and put `@RequirePermissions(...)` on the endpoint. Never gate a
 * guard on a role name — always on a permission key, or roles stop being configurable.
 */

export const ADMIN_PERMISSION_GROUPS = [
  {
    key: 'platform',
    label: 'Platform',
    permissions: [
      {
        key: 'platform.dashboard.view',
        label: 'View admin dashboard',
        description: 'See the admin landing page and platform-wide counts.',
      },
    ],
  },
  {
    key: 'admins',
    label: 'Admin accounts',
    permissions: [
      { key: 'admins.read', label: 'View admin accounts', description: 'List admin users and see their assigned roles.' },
      {
        key: 'admins.write',
        label: 'Create and edit admin accounts',
        description: 'Create admins, edit their details, assign roles, enable or disable accounts.',
      },
      { key: 'admins.delete', label: 'Delete admin accounts', description: 'Permanently remove an admin account.' },
      {
        key: 'admins.security',
        label: 'Manage admin security',
        description: 'Force sign-out, set passwords, and reset MFA for other admins.',
      },
    ],
  },
  {
    key: 'roles',
    label: 'Roles and permissions',
    permissions: [
      { key: 'roles.read', label: 'View roles', description: 'List roles and the permissions attached to them.' },
      { key: 'roles.write', label: 'Create and edit roles', description: 'Create roles and change which permissions they grant.' },
      { key: 'roles.delete', label: 'Delete roles', description: 'Remove a role that is no longer assigned to anyone.' },
    ],
  },
  {
    key: 'users',
    label: 'Platform users',
    permissions: [
      { key: 'users.read', label: 'View users', description: 'Search and view end-user accounts and their usage counts.' },
      { key: 'users.write', label: 'Edit users', description: 'Change a user plan or cancel a scheduled account deletion.' },
      { key: 'users.security', label: 'User security actions', description: 'Send password resets and force sign-out for end users.' },
      { key: 'users.delete', label: 'Delete users', description: 'Permanently delete an end-user account and their data.' },
    ],
  },
  {
    key: 'subscriptions',
    label: 'Subscriptions and billing',
    permissions: [
      { key: 'subscriptions.read', label: 'View subscriptions', description: 'See plans, subscription records, and billing status.' },
      {
        key: 'subscriptions.write',
        label: 'Manage subscription config',
        description: 'Edit plan definitions, pricing, and plan limits.',
      },
    ],
  },
  {
    key: 'audit',
    label: 'Audit',
    permissions: [
      { key: 'audit.read', label: 'View audit log', description: 'Read the platform-wide append-only audit trail.' },
    ],
  },
  {
    key: 'settings',
    label: 'Platform settings',
    permissions: [
      { key: 'settings.read', label: 'View settings', description: 'See platform configuration values and limits.' },
      { key: 'settings.write', label: 'Edit settings', description: 'Change platform configuration values, limits, and thresholds.' },
      {
        key: 'settings.clinical',
        label: 'Edit clinical thresholds',
        description: 'Change vitals classification ranges and preventive-care rules. Affects what the app flags as abnormal.',
      },
    ],
  },
  {
    key: 'content',
    label: 'Content',
    permissions: [
      { key: 'content.read', label: 'View content', description: 'See marketing, legal, and in-app content blocks.' },
      { key: 'content.write', label: 'Edit content', description: 'Draft changes to content blocks.' },
      { key: 'content.publish', label: 'Publish content', description: 'Make content drafts live, including legal and policy pages.' },
    ],
  },
  {
    key: 'email_templates',
    label: 'Email templates',
    permissions: [
      {
        key: 'email_templates.read',
        label: 'View email templates',
        description: 'See the wording of the emails the platform sends.',
      },
      {
        key: 'email_templates.write',
        label: 'Edit email templates',
        description:
          'Change the wording of system emails, including password reset and verification. A reworded reset email is a ready-made phishing message from the real domain.',
      },
    ],
  },
  {
    key: 'catalogs',
    label: 'Catalogs and options',
    permissions: [
      { key: 'catalogs.read', label: 'View catalogs', description: 'See health catalogs, medication frequencies, and dropdown options.' },
      { key: 'catalogs.write', label: 'Edit catalogs', description: 'Curate allergy and condition catalogs and other selectable options.' },
    ],
  },
  {
    key: 'feature_flags',
    label: 'Feature flags',
    permissions: [
      { key: 'feature_flags.read', label: 'View feature flags', description: 'See which features are enabled.' },
      { key: 'feature_flags.write', label: 'Toggle feature flags', description: 'Turn platform features on or off.' },
    ],
  },
  {
    key: 'messages',
    label: 'Messaging',
    permissions: [
      {
        key: 'messages.read',
        label: 'View own conversations',
        description: 'Read the conversations this admin is a participant in, and see who can be messaged.',
      },
      {
        key: 'messages.write',
        label: 'Message users',
        description: 'Start conversations with caregivers and patients, create group chats, and manage their members.',
      },
    ],
  },
  {
    key: 'waitlist',
    label: 'Waitlist',
    permissions: [
      { key: 'waitlist.read', label: 'View waitlist', description: 'See waitlist sign-ups and how many people are waiting.' },
      {
        key: 'waitlist.write',
        label: 'Manage waitlist',
        description: 'Change a sign-up’s status, add internal notes, and remove entries.',
      },
      { key: 'waitlist.export', label: 'Export waitlist', description: 'Download waitlist entries as a CSV.' },
    ],
  },
] as const;

export type AdminPermissionGroup = (typeof ADMIN_PERMISSION_GROUPS)[number];
export type AdminPermission = AdminPermissionGroup['permissions'][number]['key'];

export const ADMIN_PERMISSIONS: AdminPermission[] = ADMIN_PERMISSION_GROUPS.flatMap((group) =>
  group.permissions.map((permission) => permission.key),
);

const ADMIN_PERMISSION_SET = new Set<string>(ADMIN_PERMISSIONS);

export function isKnownAdminPermission(value: string): value is AdminPermission {
  return ADMIN_PERMISSION_SET.has(value);
}

/**
 * Drops any key no longer in the vocabulary. Stored rows outlive code, so a role still
 * referencing a removed permission must degrade to "not granted" rather than throw on
 * every request that admin makes.
 */
export function filterKnownPermissions(values: readonly string[]): AdminPermission[] {
  return Array.from(new Set(values.filter(isKnownAdminPermission)));
}

export const SUPER_ADMIN_ROLE_SLUG = 'super-admin';

/**
 * Seeded by the RBAC migration. `isSystem` roles cannot be deleted. The Super Admin role
 * additionally cannot have its permissions edited — otherwise the last Super Admin could
 * strip their own `roles.write` and lock the organisation out of RBAC with no recovery
 * path short of a database console.
 */
export const ADMIN_ROLE_PRESETS: {
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: AdminPermission[];
}[] = [
  {
    slug: SUPER_ADMIN_ROLE_SLUG,
    name: 'Super Admin',
    description: 'Unrestricted access to every section of the admin console, including admin accounts and roles.',
    isSystem: true,
    permissions: [...ADMIN_PERMISSIONS],
  },
  {
    slug: 'support-admin',
    name: 'Support Admin',
    description: 'Customer support: look up accounts, reset passwords, end sessions, and read the audit trail.',
    isSystem: true,
    permissions: [
      'platform.dashboard.view',
      'users.read',
      'users.security',
      'audit.read',
      'content.read',
      'catalogs.read',
      'messages.read',
      'messages.write',
    ],
  },
  {
    slug: 'finance-admin',
    name: 'Finance Admin',
    description: 'Owns subscriptions, plan definitions, and pricing configuration.',
    isSystem: true,
    permissions: ['platform.dashboard.view', 'users.read', 'subscriptions.read', 'subscriptions.write', 'audit.read'],
  },
  {
    slug: 'operations-admin',
    name: 'Operations Admin',
    description: 'Day-to-day platform operations: user accounts, waitlist, and catalog curation.',
    isSystem: true,
    permissions: [
      'platform.dashboard.view',
      'users.read',
      'users.write',
      'users.security',
      'audit.read',
      'waitlist.read',
      'waitlist.write',
      'waitlist.export',
      'catalogs.read',
      'catalogs.write',
      'messages.read',
      'messages.write',
    ],
  },
  {
    slug: 'content-admin',
    name: 'Content Admin',
    description: 'Manages marketing and in-app content, catalogs, and non-clinical settings.',
    isSystem: true,
    permissions: [
      'platform.dashboard.view',
      'content.read',
      'content.write',
      'content.publish',
      'catalogs.read',
      'catalogs.write',
      'settings.read',
      'feature_flags.read',
    ],
  },
];
