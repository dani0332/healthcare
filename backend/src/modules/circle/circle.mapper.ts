import { CareCircleMemberEntity } from './entities/care-circle-member.entity';

export type CircleMemberResponse = {
  id: string;
  profileId: string;
  userId: string | null;
  email: string;
  fullName: string;
  role: string;
  /** The effective role: a custom role's slug where one is assigned, otherwise `role`. */
  roleSlug: string;
  roleName: string | null;
  status: string;
  inviteExpiresAt: string | null;
  inviteAccepted: boolean;
  inviteAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CircleInvitePreviewResponse = {
  email: string;
  fullName: string;
  role: string;
  status: 'ready' | 'expired' | 'used';
  inviteExpiresAt: string | null;
};

export function mapCareCircleMemberEntity(
  entity: CareCircleMemberEntity,
  role?: { slug: string; name: string | null },
): CircleMemberResponse {
  return {
    id: entity.id,
    profileId: entity.profileId,
    userId: entity.userId,
    email: entity.email,
    fullName: entity.fullName,
    role: entity.role,
    roleSlug: role?.slug ?? entity.role,
    roleName: role?.name ?? null,
    status: entity.status,
    inviteExpiresAt: entity.inviteExpiresAt ? entity.inviteExpiresAt.toISOString() : null,
    inviteAccepted: entity.inviteAccepted,
    inviteAcceptedAt: entity.inviteAcceptedAt ? entity.inviteAcceptedAt.toISOString() : null,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
