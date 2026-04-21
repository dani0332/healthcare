export type QrVisibility = {
  show_age: boolean
  show_date_of_birth: boolean
  show_blood_type: boolean
  show_medical_conditions: boolean
  show_allergies: boolean
  show_medications: boolean
  show_prescribing_doctors: boolean
  show_pharmacy: boolean
  show_emergency_contact_name: boolean
  show_emergency_contact_phone: boolean
  show_primary_care_doctor: boolean
  show_insurance: boolean
  show_pinned_notes: boolean
}

export const QR_VISIBILITY_DEFAULTS: QrVisibility = {
  show_age: true,
  show_date_of_birth: false,
  show_blood_type: true,
  show_medical_conditions: true,
  show_allergies: true,
  show_medications: true,
  show_prescribing_doctors: false,
  show_pharmacy: false,
  show_emergency_contact_name: true,
  show_emergency_contact_phone: true,
  show_primary_care_doctor: false,
  show_insurance: false,
  show_pinned_notes: false,
}

export const QR_VISIBILITY_LABELS: Record<keyof QrVisibility, string> = {
  show_age: 'Age',
  show_date_of_birth: 'Date of birth',
  show_blood_type: 'Blood type',
  show_medical_conditions: 'Medical conditions',
  show_allergies: 'Allergies',
  show_medications: 'Current medications',
  show_prescribing_doctors: 'Prescribing doctors',
  show_pharmacy: 'Pharmacy',
  show_emergency_contact_name: 'Emergency contact name',
  show_emergency_contact_phone: 'Emergency contact phone',
  show_primary_care_doctor: 'Primary care doctor',
  show_insurance: 'Insurance information',
  show_pinned_notes: 'Pinned notes',
}
