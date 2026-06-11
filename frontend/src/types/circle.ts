export type CircleMemberRole = 'admin' | 'editor' | 'caregiver' | 'viewer';

export type CircleMemberStatus = 'pending' | 'active' | 'inactive';

export type CircleMember = {
  id: string;
  profileId: string;
  userId: string | null;
  email: string;
  fullName: string;
  role: CircleMemberRole;
  status: CircleMemberStatus;
  inviteToken: string | null;
  inviteExpiresAt: string | null;
  inviteAccepted: boolean;
  inviteAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InviteCircleMemberInput = {
  profileId: string;
  email: string;
  fullName: string;
  role: CircleMemberRole;
};

export type UpdateCircleMemberInput = {
  role?: CircleMemberRole;
  status?: CircleMemberStatus;
};

export type AcceptCircleInviteInput = {
  token: string;
};

export type AcceptCircleInviteResponse = {
  message: string;
  member: CircleMember;
};
