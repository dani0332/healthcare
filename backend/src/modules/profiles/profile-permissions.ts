/**
 * What someone can do inside one care profile.
 *
 * **Permissions are code-owned constants; roles are database rows.** The same split the
 * admin console already makes — a profile owner composes roles out of the keys below but
 * cannot invent a key, so an unrecognised string in a stored role grants nothing rather
 * than silently becoming a permission no guard checks.
 *
 * Scoped to a profile, always. The same person can be an admin on one relative's profile
 * and a viewer on another, so a permission only ever means anything in the context of the
 * profile it was resolved against.
 *
 * Adding a module means: add it here with the actions it genuinely supports, and check the
 * key at the endpoints that perform them. Do not add an action a module cannot do — an
 * unenforceable permission in the matrix is worse than an absent one, because the owner
 * ticks it and believes something.
 */

export type ProfileModuleAction = 'view' | 'add' | 'edit' | 'delete';

export type ProfileModuleDefinition = {
  key: string;
  label: string;
  description: string;
  /** Only the actions this module actually performs. */
  actions: ProfileModuleAction[];
  /** Overrides the generic wording where a module's actions are named differently. */
  actionLabels?: Partial<Record<ProfileModuleAction, string>>;
};

export const PROFILE_MODULES: ProfileModuleDefinition[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'The overview of today’s medications, tasks and appointments.',
    actions: ['view'],
  },
  {
    key: 'profile',
    label: 'Care profile',
    description: 'Personal details, conditions, allergies and emergency information.',
    actions: ['view', 'edit'],
  },
  {
    key: 'appointments',
    label: 'Appointments',
    description: 'Visits, timing and the appointment calendar.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'todos',
    label: 'Care tasks',
    description: 'To-dos, who owns them and follow-up.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'vitals',
    label: 'Health vitals',
    description: 'Readings, trends and reference ranges.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'medications',
    label: 'Medications',
    description: 'Prescriptions, schedules, doses and refills.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'symptoms',
    label: 'Symptoms',
    description: 'Symptom entries, severity and notes.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'documents',
    label: 'Documents',
    description: 'Uploaded records and files.',
    actions: ['view', 'add', 'edit', 'delete'],
    actionLabels: { add: 'Upload' },
  },
  {
    key: 'messages',
    label: 'Messages',
    description: 'Starting a conversation with others in this care circle.',
    // Send only. A conversation belongs to the two people in it rather than to a profile, so
    // there is no per-profile read to gate, and deleting is already limited to your own
    // messages. What is genuinely decided per profile is whether this person may message the
    // care team at all.
    actions: ['add'],
    actionLabels: { add: 'Send' },
  },
  {
    key: 'care_feed',
    label: 'Care updates',
    description: 'Notes posted to the care feed, and the public well-wishes page.',
    // No delete: a note can only ever be removed by the person who wrote it, so there is no
    // endpoint for deleting somebody else's and no permission to describe one.
    actions: ['view', 'add', 'edit'],
    actionLabels: { add: 'Post', edit: 'Pin, moderate and manage the public page' },
  },
  {
    key: 'circle',
    label: 'Care circle',
    description: 'Who has access to this profile, and at what level.',
    actions: ['view', 'add', 'edit', 'delete'],
    actionLabels: { add: 'Invite', delete: 'Remove' },
  },
  {
    key: 'checkins',
    label: 'Caregiver check-in',
    description: 'Daily mood, sleep, appetite and medication notes.',
    actions: ['view', 'add', 'edit'],
  },
  {
    key: 'preventive_care',
    label: 'Preventive care',
    description: 'Screenings and the reminders that go with them.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'bills',
    label: 'Bills and payments',
    description: 'Premiums, utilities and care expenses.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'contacts',
    label: 'Contacts',
    description: 'Providers, legal contacts and helpers.',
    actions: ['view', 'add', 'edit', 'delete'],
  },
  {
    key: 'qr',
    label: 'LunaTag emergency card',
    description: 'The emergency card and what a first responder can see.',
    actions: ['view', 'edit'],
  },
];

export type ProfilePermission = string;

function key(module: string, action: ProfileModuleAction): ProfilePermission {
  return `${module}.${action}`;
}

export const PROFILE_PERMISSIONS: ProfilePermission[] = PROFILE_MODULES.flatMap((module) =>
  module.actions.map((action) => key(module.key, action)),
);

const PERMISSION_SET = new Set(PROFILE_PERMISSIONS);

export function isKnownProfilePermission(value: string): boolean {
  return PERMISSION_SET.has(value);
}

/**
 * Drops anything no longer in the vocabulary.
 *
 * Stored roles outlive the code that wrote them, so a role still naming a removed module
 * must degrade to "not granted" rather than throw on every request that member makes.
 */
export function filterKnownProfilePermissions(values: readonly string[]): ProfilePermission[] {
  return Array.from(new Set(values.filter(isKnownProfilePermission)));
}

/** Everything. What an owner has, and what the Admin role is seeded with. */
export const ALL_PROFILE_PERMISSIONS: ProfilePermission[] = [...PROFILE_PERMISSIONS];

const viewEverything = PROFILE_MODULES.filter((module) => module.actions.includes('view')).map((module) =>
  key(module.key, 'view'),
);

function allActionsFor(modules: string[]): ProfilePermission[] {
  return PROFILE_MODULES.filter((module) => modules.includes(module.key)).flatMap((module) =>
    module.actions.map((action) => key(module.key, action)),
  );
}

/**
 * The lists below are composed from overlapping pieces — "every view" plus "everything on
 * these modules" — so they are deduplicated here. Without this a role's permission count is
 * meaningless and the matrix UI renders the same key twice.
 */
function unique(permissions: ProfilePermission[]): ProfilePermission[] {
  return Array.from(new Set(permissions));
}

/**
 * The roles that exist on every profile, and what they start with.
 *
 * `slug` matches the existing `CircleMemberRole` values, which is what lets a member
 * invited before any of this existed resolve to the same access they already had.
 */
export const SYSTEM_PROFILE_ROLES: {
  slug: string;
  name: string;
  description: string;
  permissions: ProfilePermission[];
}[] = [
  {
    slug: 'admin',
    name: 'Admin',
    description: 'Full access to this care profile, including inviting and removing caregivers.',
    permissions: [...ALL_PROFILE_PERMISSIONS],
  },
  {
    slug: 'editor',
    name: 'Editor',
    description: 'Can view and update day-to-day care, without managing who has access.',
    permissions: unique([
      ...viewEverything,
      ...allActionsFor([
        'appointments',
        'todos',
        'vitals',
        'medications',
        'symptoms',
        'documents',
        'checkins',
        'preventive_care',
        'contacts',
      ]),
      'profile.edit',
      'messages.add',
      'care_feed.add',
      'qr.edit',
    ]),
  },
  {
    slug: 'caregiver',
    name: 'Caregiver',
    description: 'Logs day-to-day care. Can record what happened without changing the record around it.',
    permissions: unique([
      ...viewEverything.filter((permission) => !permission.startsWith('bills.')),
      'appointments.add',
      'todos.add',
      'todos.edit',
      'vitals.add',
      'medications.add',
      'symptoms.add',
      'documents.add',
      'checkins.add',
      'checkins.edit',
      // Marking a screening done or snoozing it is logging care, not restructuring it.
      'preventive_care.edit',
      'messages.add',
      'care_feed.add',
    ]),
  },
  {
    slug: 'viewer',
    name: 'Viewer',
    description: 'Read-only. Can see what is shared and send messages, but change nothing.',
    permissions: unique([
      ...viewEverything.filter((permission) => !permission.startsWith('bills.')),
      'messages.add',
    ]),
  },
];

const SYSTEM_ROLES_BY_SLUG = new Map(SYSTEM_PROFILE_ROLES.map((role) => [role.slug, role]));

/**
 * The permissions a legacy member resolves to.
 *
 * Members invited before roles became rows carry only the old enum. Mapping it here is what
 * keeps their access identical on the day this ships — nobody loses anything, and nobody
 * silently gains anything either.
 */
export function permissionsForSystemRole(slug: string): ProfilePermission[] {
  return [...(SYSTEM_ROLES_BY_SLUG.get(slug)?.permissions ?? [])];
}

/** Actions that change something. Used to answer the coarse "can this person edit?". */
export const WRITE_ACTIONS: ProfileModuleAction[] = ['add', 'edit', 'delete'];

export function isWritePermission(permission: string) {
  const action = permission.split('.')[1] as ProfileModuleAction | undefined;
  return action !== undefined && WRITE_ACTIONS.includes(action);
}

/**
 * Modules whose write actions do not amount to editing the care record.
 *
 * Sending a message is a write, but a viewer has always been able to message the care team
 * while changing nothing about the record itself. Counting it would hand every viewer the
 * coarse write gate that guards profile edits, which is the opposite of what Viewer means.
 */
const NON_RECORD_WRITE_MODULES = new Set(['messages']);

/**
 * The coarse "can this person change anything on the profile?" question.
 *
 * Several modules still ask it through `canEdit` rather than naming a permission, so it
 * lives here rather than being re-derived at each call site.
 */
export function grantsRecordWrite(permissions: readonly string[]) {
  return permissions.some(
    (permission) => isWritePermission(permission) && !NON_RECORD_WRITE_MODULES.has(permission.split('.')[0]),
  );
}

/** The permissions that let someone change who has access to a profile. */
export const CIRCLE_MANAGEMENT_PERMISSIONS = ['circle.add', 'circle.edit', 'circle.delete'];

export function grantsCircleManagement(permissions: readonly string[]) {
  const set = permissions instanceof Set ? permissions : new Set(permissions);
  return CIRCLE_MANAGEMENT_PERMISSIONS.some((permission) => set.has(permission));
}

/**
 * The legacy `CircleMemberRole` a set of permissions is closest to.
 *
 * `care_circle_members.role` is still read in places that predate the matrix — the invite
 * email, the admin console's member list, `care-feed` — so a member on a custom role needs
 * an enum that degrades sensibly rather than defaulting to viewer.
 */
export function closestLegacyRole(permissions: readonly string[]): 'admin' | 'editor' | 'caregiver' | 'viewer' {
  if (grantsCircleManagement(permissions)) return 'admin';
  if (permissions.includes('profile.edit')) return 'editor';
  if (grantsRecordWrite(permissions)) return 'caregiver';
  return 'viewer';
}
