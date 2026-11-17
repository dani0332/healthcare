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
  /** The care profile this account opens on. Null means choose automatically. */
  defaultProfileId?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type NotificationPreferenceKey =
  | 'notify_medication_reminders'
  | 'notify_refill_alerts'
  | 'notify_appointment_reminders'
  | 'notify_bill_alerts'
  | 'notify_checkin_reminder';

export type NotificationPreferences = Record<NotificationPreferenceKey, boolean>;

export type UserGuideProgress = {
  id?: string;
  userId?: string;
  currentStep: string;
  completedSteps: string[];
  lastRoute: string | null;
  activeProfileId?: string | null;
  createdAt?: string;
  updatedAt?: string;
};
