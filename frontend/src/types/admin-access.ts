export type AdminRoleSummary = {
  id: string;
  slug: string;
  name: string;
};

export type AdminSession = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  permissions: string[];
  roles: AdminRoleSummary[];
  isSuperAdmin: boolean;
  lastLoginAt: string | null;
};

export type AdminAuthResponse = {
  authenticated: boolean;
  admin: AdminSession | null;
  mfaChallengeRequired?: boolean;
  mfaEnrollmentRequired?: boolean;
  mustChangePassword?: boolean;
  message?: string;
  otpauthUrl?: string;
  mfaSecret?: string;
  backupCodes?: string[];
};

export type AdminPermissionDefinition = {
  key: string;
  label: string;
  description: string;
};

export type AdminPermissionGroup = {
  key: string;
  label: string;
  permissions: AdminPermissionDefinition[];
};

export type AdminPermissionCatalog = {
  groups: AdminPermissionGroup[];
};

export type AdminRole = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isEditable: boolean;
  permissions: string[];
  assignedAdminCount: number;
};

export type AdminAccount = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  isLockedOut: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: AdminRoleSummary[];
  permissions: string[];
  isSuperAdmin: boolean;
};

export type AdminAccountsResponse = {
  admins: AdminAccount[];
  total: number;
  page: number;
  pageSize: number;
};

export type CreateAdminAccountInput = {
  email: string;
  fullName: string;
  temporaryPassword?: string;
  roleIds: string[];
};

export type CreateAdminAccountResponse = {
  admin: AdminAccount;
  /** Shown once at creation; the server keeps only a hash. */
  temporaryPassword: string;
};

export type UpdateAdminAccountInput = {
  id: string;
  fullName?: string;
  isActive?: boolean;
  roleIds?: string[];
};

export type AdminRoleInput = {
  name: string;
  description?: string;
  permissions: string[];
};
