export const QR_VISIBILITY_DEFAULTS = {
  showAge: true,
  showDateOfBirth: false,
  showBloodType: true,
  showMedicalConditions: true,
  showAllergies: true,
  showMedications: true,
  showPrescribingDoctors: false,
  showPharmacy: false,
  showEmergencyContactName: true,
  showEmergencyContactPhone: true,
  showPrimaryCareDoctor: false,
  showInsurance: false,
  showPinnedNotes: false,
} as const;

export const QR_VISIBLE_FIELDS = [
  'showAge',
  'showDateOfBirth',
  'showBloodType',
  'showMedicalConditions',
  'showAllergies',
  'showMedications',
  'showPrescribingDoctors',
  'showPharmacy',
  'showEmergencyContactName',
  'showEmergencyContactPhone',
  'showPrimaryCareDoctor',
  'showInsurance',
  'showPinnedNotes',
] as const;

export type QrVisibilityField = (typeof QR_VISIBLE_FIELDS)[number];
