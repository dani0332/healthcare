export type UserMode = 'self' | 'caregiver';

export type OnboardingPrimaryConcern =
  | 'medications'
  | 'appointments'
  | 'emergency'
  | 'coordination';

export type UserPreferences = {
  id?: string;
  userId?: string;
  mode: UserMode;
  notificationSettings: Record<string, unknown>;
  primaryConcern: OnboardingPrimaryConcern | null;
  onboardingCompleted: boolean;
  onboardingChecklistDismissed: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type UserGuideProgress = {
  id?: string;
  userId?: string;
  currentStep: string;
  completedSteps: string[];
  lastRoute: string | null;
  createdAt?: string;
  updatedAt?: string;
};
