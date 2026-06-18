import { AuditLogEntity } from './entities/audit-log.entity';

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

export function mapAuditLogEntry(log: AuditLogEntity): AuditLogEntry {
  return {
    id: log.id,
    user_id: log.userId,
    user_email: log.userEmail,
    user_name: log.userName ?? (typeof log.metadata?.userFullName === 'string' ? log.metadata.userFullName : log.userEmail),
    action: log.action,
    resource_type: log.resourceType,
    resource_id: log.resourceId,
    profile_id: log.profileId,
    metadata: log.metadata ?? {},
    created_at: log.createdAt.toISOString(),
  };
}
