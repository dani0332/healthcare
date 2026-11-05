import { UserEntity } from './entities/user.entity';
import { UserProfileResponse } from './types/users.types';

export function mapUserProfile(user: UserEntity): UserProfileResponse {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    timezone: user.timezone,
    emailVerified: user.emailVerified,
    mfaEnabled: user.mfaEnabled,
    isAdmin: user.isAdmin,
    plan: user.plan,
    preferences: user.preferences ?? null,
    guideProgress: user.guideProgress ?? null,
    // Shown on the Settings page, which previously displayed a hardcoded
    // "Today, 8:45 AM" because the real value was never sent to the client.
    //
    // `previousLoginAt`, not `lastLoginAt`: the latter is written as the current sign-in
    // completes, so sending it made the row say "a few seconds ago" every time anyone
    // looked -- true, and no more use than the hardcoded value had been.
    lastLoginAt: user.previousLoginAt ?? null,
    // "Member since" on Settings. It used to be read off whichever care profile was
    // selected, which made the account's own age depend on which profile was in view.
    createdAt: user.createdAt,
    credentialsUpdatedAt: user.credentialsUpdatedAt,
    deletionRequestedAt: user.deletionRequestedAt,
    deletionDueAt: user.deletionDueAt,
  };
}
