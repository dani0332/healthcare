import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { normalizeAuditAction, normalizeAuditResourceType } from '../audit/audit.mapper';
import { UserEntity } from '../users/entities/user.entity';

export type AdminUserDetails = {
  id: string;
  email: string;
  fullName: string;
  plan: string;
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

export function mapAdminUser(
  user: UserEntity,
  counts: { profileCount: number; totalMedications: number; totalDocuments: number },
): AdminUserDetails {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName ?? '',
    plan: user.plan,
    createdAt: user.createdAt.toISOString(),
    lastSignIn: user.lastLoginAt?.toISOString() ?? null,
    emailConfirmed: user.emailVerified,
    profileCount: counts.profileCount,
    totalMedications: counts.totalMedications,
    totalDocuments: counts.totalDocuments,
    deletionScheduled: Boolean(user.deletionDueAt && !user.deletedAt),
    deletionDueAt: user.deletionDueAt?.toISOString() ?? null,
    isAdmin: user.isAdmin,
  };
}

export function mapAuditLog(log: AuditLogEntity): AdminAuditLogEntry {
  const persistedName = log.userName?.trim() || null;
  return {
    id: log.id,
    user_id: log.userId,
    action: normalizeAuditAction(log.action),
    resource_type: normalizeAuditResourceType(log.resourceType),
    resource_id: log.resourceId,
    profile_id: log.profileId,
    metadata: log.metadata ?? {},
    created_at: log.createdAt.toISOString(),
    user_email: log.userEmail,
    user_name: persistedName && persistedName !== log.userEmail
      ? persistedName
      : log.user?.fullName?.trim() || persistedName || log.userEmail,
    ip_address: log.ipAddress,
    user_agent: log.userAgent,
  };
}
