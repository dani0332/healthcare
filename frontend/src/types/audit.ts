export type AuditLogEntry = {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  profile_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type AuditLogResponse = {
  logs: AuditLogEntry[];
  total: number;
};

export type AuditLogQuery = {
  limit?: number;
  action?: string;
  resourceType?: string;
};
