export type CircleMemberRole = 'admin' | 'editor' | 'caregiver' | 'viewer';

export type CircleMemberStatus = 'pending' | 'active' | 'inactive';

export type CircleMember = {
  id: string;
  profileId: string;
  userId: string | null;
  email: string;
  fullName: string;
  role: CircleMemberRole;
  /** The effective role: a custom role's slug where one is assigned, otherwise `role`. */
  roleSlug: string;
  roleName: string | null;
  status: CircleMemberStatus;
  inviteExpiresAt: string | null;
  inviteAccepted: boolean;
  inviteAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InviteCircleMemberInput = {
  profileId: string;
  profileIds?: string[];
  email: string;
  fullName: string;
  role: CircleMemberRole;
  /** A role defined on this profile, built-in or custom. Takes precedence over `role`. */
  roleSlug?: string;
};

export type UpdateCircleMemberInput = {
  role?: CircleMemberRole;
  roleSlug?: string;
  status?: CircleMemberStatus;
};

export type AcceptCircleInviteInput = {
  token: string;
};

export type AcceptCircleInviteResponse = {
  message: string;
  member: CircleMember;
};

export type CircleInvitePreview = {
  email: string;
  /** The invited address with most of it hidden, for anything shown on screen. */
  maskedEmail: string;
  /** Whether that address already has a Welluna account, which decides sign in or sign up. */
  hasAccount: boolean;
  fullName: string;
  role: CircleMemberRole;
  status: 'ready' | 'expired' | 'used';
  inviteExpiresAt: string | null;
  /** The care profile the invitation is for, so a spent link can still offer it. */
  profileId: string;
  profileName: string;
  /** Who accepted it. Compared with the signed-in account; a spent invite masks the email. */
  acceptedByUserId: string | null;
};
