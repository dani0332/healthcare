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
  /**
   * Which care profile the invitation is for.
   *
   * Carried so a link that has already been used can offer the profile rather than only
   * saying the link is spent -- somebody re-opening their own invitation is usually trying
   * to get to the thing it gave them.
   */
  profileId: string;
  profileName: string;
  /**
   * Who accepted it, when it has been accepted.
   *
   * The page compares this with the signed-in account to decide between "you already have
   * access" and "this link has already been used" -- it cannot compare addresses, because a
   * spent invitation only reports a masked one.
   */
  acceptedByUserId: string | null;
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
