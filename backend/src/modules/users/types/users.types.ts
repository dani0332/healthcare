import { UserGuideProgressEntity } from '../entities/user-guide-progress.entity';
import { UserPreferencesEntity } from '../entities/user-preferences.entity';
import { OnboardingPrimaryConcern, UserPlan, UserMode } from '../entities/user.enums';

export interface UserProfileResponse {
  id: string;
  email: string;
  fullName: string | null;
  timezone: string | null;
  emailVerified: boolean;
  mfaEnabled: boolean;
  isAdmin: boolean;
  plan: UserPlan;
  preferences: UserPreferencesEntity | null;
  guideProgress: UserGuideProgressEntity | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  credentialsUpdatedAt: Date;
  deletionRequestedAt: Date | null;
  deletionDueAt: Date | null;
}

export interface UpdateMeDtoInput {
  fullName?: string;
  timezone?: string;
}

export interface UpdatePreferencesDtoInput {
  mode?: UserMode;
  notificationSettings?: Record<string, unknown>;
  primaryConcern?: OnboardingPrimaryConcern | null;
  onboardingCompleted?: boolean;
  onboardingChecklistDismissed?: boolean;
  defaultProfileId?: string | null;
}

export interface UpdateGuideProgressDtoInput {
  currentStep?: string;
  completedSteps?: string[];
  completedItems?: string[];
  lastRoute?: string | null;
  activeProfileId?: string | null;
}
