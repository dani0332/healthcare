export type ProfileModuleAction = 'view' | 'add' | 'edit' | 'delete';

export type ProfileModule = {
  key: string;
  label: string;
  description: string;
  /** Only the actions this module actually performs, so the matrix never offers a dead box. */
  actions: ProfileModuleAction[];
  actionLabels?: Partial<Record<ProfileModuleAction, string>>;
};

export type ProfileRole = {
  /** Null until the role is customised: a built-in role follows the code defaults. */
  id: string | null;
  slug: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  /** False for Owner alone, which always has everything. */
  isEditable: boolean;
  isCustomised: boolean;
  permissions: string[];
  /** Present for built-in roles, so the panel can offer a reset. */
  defaultPermissions?: string[];
};

export type ProfileRolesResponse = {
  modules: ProfileModule[];
  roles: ProfileRole[];
};

export type ProfileAccessResponse = {
  profileId: string;
  isOwner: boolean;
  roleSlug: string | null;
  roleName: string | null;
  permissions: string[];
  canEdit: boolean;
  canManageCircle: boolean;
};

export type SaveProfileRoleInput = {
  profileId: string;
  slug: string;
  name?: string;
  description?: string;
  permissions: string[];
};

export type CreateProfileRoleInput = {
  profileId: string;
  name: string;
  description?: string;
  permissions: string[];
};
