export enum CareProfileRelationship {
  PARENT = 'parent',
  SPOUSE = 'spouse',
  SIBLING = 'sibling',
  CHILD = 'child',
  FRIEND = 'friend',
  OTHER = 'other',
  SELF = 'self',
}

export enum CareProfileGender {
  MALE = 'male',
  FEMALE = 'female',
  NON_BINARY = 'non-binary',
  PREFER_NOT_TO_SAY = 'prefer_not_to_say',
}

export enum BloodType {
  A_POSITIVE = 'A+',
  A_NEGATIVE = 'A-',
  B_POSITIVE = 'B+',
  B_NEGATIVE = 'B-',
  AB_POSITIVE = 'AB+',
  AB_NEGATIVE = 'AB-',
  O_POSITIVE = 'O+',
  O_NEGATIVE = 'O-',
  UNKNOWN = 'unknown',
}

export enum CareSituation {
  INDEPENDENT = 'independent',
  FAMILY = 'family',
  PROFESSIONAL = 'professional',
  FACILITY = 'facility',
}

export enum VitalType {
  BLOOD_PRESSURE = 'blood_pressure',
  BLOOD_SUGAR = 'blood_sugar',
  WEIGHT = 'weight',
  OXYGEN = 'oxygen',
  TEMPERATURE = 'temperature',
  HEART_RATE = 'heart_rate',
  OTHER = 'other',
}

export enum BloodSugarUnit {
  MG_DL = 'mg/dL',
  MMOL_L = 'mmol/L',
}

export enum BloodSugarContext {
  FASTING = 'fasting',
  POST_MEAL = 'post_meal',
  RANDOM = 'random',
}

export enum DocumentCategory {
  GENERAL = 'general',
  INSURANCE = 'insurance',
  PRESCRIPTION = 'prescription',
  LEGAL = 'legal',
  ADVANCED_DIRECTIVE = 'advanced-directive',
  DNR = 'dnr',
  HEALTHCARE_POA = 'healthcare-poa',
  POLST_MOLST = 'polst-molst',
  MEDICAL_RECORD = 'medical-record',
  GLASSES_RX = 'glasses-rx',
  OTHER = 'other',
}

export enum CheckinAppetite {
  POOR = 'poor',
  FAIR = 'fair',
  GOOD = 'good',
  EXCELLENT = 'excellent',
}

export enum CheckinMood {
  SAD = 'sad',
  ANXIOUS = 'anxious',
  NEUTRAL = 'neutral',
  CALM = 'calm',
  CONTENT = 'content',
  HAPPY = 'happy',
}

export enum CheckinQuality {
  POOR = 'poor',
  FAIR = 'fair',
  GOOD = 'good',
  EXCELLENT = 'excellent',
}

export enum BillCategory {
  INSURANCE = 'insurance',
  PRESCRIPTION = 'prescription',
  UTILITY = 'utility',
  MEDICAL = 'medical',
  SUBSCRIPTION = 'subscription',
  OTHER = 'other',
}

export enum BillRecurrence {
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  ANNUALLY = 'annually',
}

export enum BillStatus {
  DUE = 'due',
  PAID = 'paid',
  OVERDUE = 'overdue',
}

/** Whether a contact is a person or a business. */
export enum ContactType {
  INDIVIDUAL = 'individual',
  ORGANIZATION = 'organization',
}

export enum ContactCategory {
  MEDICAL = 'medical',
  CARE_CIRCLE = 'care_circle',
  LEGAL = 'legal',
  GENERAL = 'general',
}

export enum CircleMemberRole {
  ADMIN = 'admin',
  EDITOR = 'editor',
  CAREGIVER = 'caregiver',
  VIEWER = 'viewer',
}

export enum CircleMemberStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  /**
   * Over the allowance of the plan the account moved down to.
   *
   * Distinct from `INACTIVE`, which is somebody the owner removed. A paused member has no
   * access and has lost nothing: their membership, their role and their history are intact,
   * and an upgrade restores them without a fresh invitation. Treat `PAUSED` as "no access"
   * everywhere access is decided, and as "still a member" everywhere membership is listed.
   */
  PAUSED = 'paused',
}

export enum TodoPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum TodoStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELED = 'cancelled',
  DONE = 'done',
}

export enum WellWishStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  TRIALING = 'trialing',
  PAST_DUE = 'past_due',
  CANCELED = 'canceled',
  UNPAID = 'unpaid',
}
