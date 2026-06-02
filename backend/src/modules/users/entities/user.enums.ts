export enum UserPlan {
  ESSENTIAL = 'essential',
  SOLO = 'solo',
  DUO = 'duo',
  FAMILY = 'family',
}

export enum UserMode {
  SELF = 'self',
  CAREGIVER = 'caregiver',
}

export enum OnboardingPrimaryConcern {
  MEDICATIONS = 'medications',
  APPOINTMENTS = 'appointments',
  EMERGENCY = 'emergency',
  COORDINATION = 'coordination',
}

export enum TermsAcceptanceStatus {
  ACCEPTED = 'accepted',
}

export enum SecurityTokenPurpose {
  EMAIL_VERIFICATION = 'email_verification',
  LOGIN_VERIFICATION = 'login_verification',
  PASSWORD_RESET = 'password_reset',
  MFA_RECOVERY = 'mfa_recovery',
}
