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

const CANONICAL_ACTIONS: Record<string, string> = {
  list_profiles: 'view_profile',
  list_medications: 'view_medications',
  list_appointments: 'view_appointments',
  list_upcoming_appointments: 'view_appointments',
  list_vitals: 'view_vitals',
  create_vital: 'log_vital',
  list_circle_members: 'view_circle',
  list_todos: 'view_todos',
};

export function normalizeAuditAction(action: string) {
  return CANONICAL_ACTIONS[action] ?? action;
}

export function normalizeAuditResourceType(resourceType: string) {
  return resourceType === 'care_profile' ? 'profile' : resourceType;
}

export function mapAuditLogEntry(log: AuditLogEntity): AuditLogEntry {
  const persistedName = log.userName?.trim() || null;
  const resolvedName = persistedName && persistedName !== log.userEmail
    ? persistedName
    : log.user?.fullName?.trim() || persistedName || log.userEmail;
  return {
    id: log.id,
    user_id: log.userId,
    user_email: log.userEmail,
    user_name: resolvedName ?? (typeof log.metadata?.userFullName === 'string' ? log.metadata.userFullName : log.userEmail),
    action: normalizeAuditAction(log.action),
    resource_type: normalizeAuditResourceType(log.resourceType),
    resource_id: log.resourceId,
    profile_id: log.profileId,
    metadata: log.metadata ?? {},
    created_at: log.createdAt.toISOString(),
  };
}
