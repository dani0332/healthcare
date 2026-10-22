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
    lastLoginAt: user.lastLoginAt ?? null,
    credentialsUpdatedAt: user.credentialsUpdatedAt,
    deletionRequestedAt: user.deletionRequestedAt,
    deletionDueAt: user.deletionDueAt,
  };
}
