import type { AuthUser } from './auth';
import type { OnboardingPrimaryConcern, UserGuideProgress, UserMode, UserPreferences } from './user';
import type { CareProfile } from './profiles';

export type OnboardingStepKey =
  | 'concern'
  | 'mode'
  | 'preview'
  | 'profile'
  | 'health-info'
  | 'medication'
  | 'circle'
  | 'done';

export type OnboardingStateResponse = {
  user: AuthUser;
  preferences: UserPreferences | null;
  guideProgress: UserGuideProgress | null;
  currentTermsVersion: string;
  hasAcceptedCurrentTerms: boolean;
  latestProfile: CareProfile | null;
  profileCount: number;
  medicationCount: number;
};

export type UpdateOnboardingStateInput = {
  mode?: UserMode;
  primaryConcern?: OnboardingPrimaryConcern;
  onboardingChecklistDismissed?: boolean;
  currentStep?: OnboardingStepKey;
  completedSteps?: string[];
  lastRoute?: string | null;
  activeProfileId?: string | null;
};

export type CompleteOnboardingInput = {
  termsVersion?: string;
  destination?: string;
};

export type CompleteOnboardingResponse = {
  message: string;
  redirectTo: string;
  state: OnboardingStateResponse;
};
