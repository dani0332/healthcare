import { CareCircleMemberEntity } from './entities/care-circle-member.entity';

export type CircleMemberResponse = {
  id: string;
  profileId: string;
  userId: string | null;
  email: string;
  fullName: string;
  role: string;
  status: string;
  inviteToken: string | null;
  inviteExpiresAt: string | null;
  inviteAccepted: boolean;
  inviteAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export function mapCareCircleMemberEntity(entity: CareCircleMemberEntity): CircleMemberResponse {
  return {
    id: entity.id,
    profileId: entity.profileId,
    userId: entity.userId,
    email: entity.email,
    fullName: entity.fullName,
    role: entity.role,
    status: entity.status,
    inviteToken: entity.inviteToken,
    inviteExpiresAt: entity.inviteExpiresAt ? entity.inviteExpiresAt.toISOString() : null,
    inviteAccepted: entity.inviteAccepted,
    inviteAcceptedAt: entity.inviteAcceptedAt ? entity.inviteAcceptedAt.toISOString() : null,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
