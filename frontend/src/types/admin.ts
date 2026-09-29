export type AdminUserDetails = {
  id: string;
  email: string;
  fullName: string;
  plan: 'essential' | 'solo' | 'duo' | 'family';
  createdAt: string;
  lastSignIn: string | null;
  emailConfirmed: boolean;
  profileCount: number;
  totalMedications: number;
  totalDocuments: number;
  deletionScheduled: boolean;
  deletionDueAt: string | null;
  isAdmin: boolean;
};

export type AdminStats = {
  totalUsers: number;
  totalProfiles: number;
  totalMedications: number;
  totalDocuments: number;
  pendingDeletions: number;
  waitlistTotal: number;
};

export type AdminAuditLogEntry = {
  id: string;
  user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  profile_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  user_email?: string | null;
  user_name?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
};

export type AdminUsersResponse = {
  users: AdminUserDetails[];
  total: number;
};

export type AdminAuditResponse = {
  logs: AdminAuditLogEntry[];
  total: number;
};

export type AdminUserAuditResponse = {
  data: AdminAuditLogEntry[];
};

export type AdminMessageResponse = {
  message?: string;
};
