import type { QrEmergencyCardRecord, QrVisibility } from '@/types/qr';

export const QR_VISIBILITY_DEFAULTS: QrVisibility = {
  show_age: true,
  show_date_of_birth: false,
  show_blood_type: true,
  show_medical_conditions: true,
  show_allergies: true,
  show_medications: true,
  show_medical_directives: false,
  show_prescribing_doctors: false,
  show_pharmacy: false,
  show_emergency_contact_name: true,
  show_emergency_contact_phone: true,
  show_primary_care_doctor: false,
  show_insurance: false,
  show_pinned_notes: false,
  show_preferred_hospital: false,
  show_preferred_language: false,
  show_additional_emergency_contacts: false,
};

export const QR_VISIBILITY_LABELS: Record<keyof QrVisibility, string> = {
  show_age: 'Age',
  show_date_of_birth: 'Date of birth',
  show_blood_type: 'Blood type',
  show_medical_conditions: 'Medical conditions',
  show_allergies: 'Allergies',
  show_medications: 'Current medications',
  show_medical_directives: 'Medical Directive',
  show_prescribing_doctors: 'Prescribing doctors',
  show_pharmacy: 'Pharmacy',
  show_emergency_contact_name: 'Emergency contact name',
  show_emergency_contact_phone: 'Emergency contact phone',
  show_primary_care_doctor: 'Primary care doctor',
  show_insurance: 'Insurance information',
  show_pinned_notes: 'Pinned notes',
  show_preferred_hospital: 'Preferred hospital',
  show_preferred_language: 'Preferred language',
  show_additional_emergency_contacts: 'Additional emergency contacts',
};

export const QR_VISIBLE_TOGGLE_FIELDS: (keyof QrVisibility)[] = [
  'show_age',
  'show_date_of_birth',
  'show_blood_type',
  'show_medical_conditions',
  'show_allergies',
  'show_medications',
  'show_medical_directives',
  'show_emergency_contact_name',
  'show_emergency_contact_phone',
  'show_primary_care_doctor',
  'show_insurance',
  'show_pinned_notes',
  'show_preferred_hospital',
  'show_preferred_language',
  'show_additional_emergency_contacts',
];

export function normalizeQrVisibility(visibility?: Partial<QrVisibility> | null): QrVisibility {
  return {
    ...QR_VISIBILITY_DEFAULTS,
    ...(visibility ?? {}),
  };
}

export function calculateAge(dateOfBirth: string | null) {
  if (!dateOfBirth) {
    return null;
  }

  const birthDate = new Date(dateOfBirth);
  if (Number.isNaN(birthDate.getTime())) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }

  return age;
}

export function formatQrDate(value: string | null, options?: Intl.DateTimeFormatOptions) {
  if (!value) {
    return null;
  }

  const date = new Date(value.includes('T') ? value : `${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString('en-US', options ?? { year: 'numeric', month: 'long', day: 'numeric' });
}

export function hasAnyQrPreviewSection(record: Pick<QrEmergencyCardRecord, 'emergency_preferences' | 'profile' | 'medications' | 'visibility'>) {
  const { emergency_preferences, profile, medications, visibility } = record;

  const hasEmergencyContact =
    (visibility.show_emergency_contact_name && Boolean(profile.emergency_contact_name)) ||
    (visibility.show_emergency_contact_phone && Boolean(profile.emergency_contact_phone)) ||
    (visibility.show_additional_emergency_contacts &&
      emergency_preferences.emergency_contacts.some((contact) => Boolean(contact.name || contact.phone)));

  return Boolean(
    (visibility.show_age && (profile.age ?? calculateAge(profile.date_of_birth)) !== null) ||
      (visibility.show_date_of_birth && profile.date_of_birth) ||
      (visibility.show_blood_type && profile.blood_type) ||
      (visibility.show_medical_conditions && profile.medical_conditions.length > 0) ||
      visibility.show_allergies ||
      visibility.show_medications ||
      (visibility.show_preferred_hospital &&
        (emergency_preferences.preferred_hospital_name || emergency_preferences.preferred_hospital_location)) ||
      (visibility.show_preferred_language && emergency_preferences.language) ||
      hasEmergencyContact ||
      (visibility.show_primary_care_doctor && profile.primary_care_doctor) ||
      (visibility.show_insurance && profile.insurance_provider) ||
      (visibility.show_pinned_notes && profile.pinned_notes) ||
      (visibility.show_medications && medications.length > 0) ||
      visibility.show_medical_directives,
  );
}
