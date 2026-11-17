export type QrVisibility = {
  show_age: boolean;
  show_date_of_birth: boolean;
  show_blood_type: boolean;
  show_medical_conditions: boolean;
  show_allergies: boolean;
  show_medications: boolean;
  show_medical_directives: boolean;
  show_prescribing_doctors: boolean;
  show_pharmacy: boolean;
  show_emergency_contact_name: boolean;
  show_emergency_contact_phone: boolean;
  show_primary_care_doctor: boolean;
  show_insurance: boolean;
  show_pinned_notes: boolean;
  show_preferred_hospital: boolean;
  show_preferred_language: boolean;
  show_additional_emergency_contacts: boolean;
};

export type QrEmergencyContact = {
  name: string;
  phone: string;
  relationship: string | null;
  /** Whether this contact is published on the LunaTag. Absent means yes. */
  show_on_tag?: boolean;
};

export type QrEmergencyPreferences = {
  preferred_hospital_name: string | null;
  preferred_hospital_location: string | null;
  language: string | null;
  emergency_contacts: QrEmergencyContact[];
};

export type QrProfileSnapshot = {
  full_name: string;
  /** The care recipient's photo. Null when none is uploaded, or on the public card. */
  photo_url: string | null;
  gender: string | null;
  age: number | null;
  date_of_birth: string | null;
  blood_type: string | null;
  medical_conditions: string[];
  allergies: string[];
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relationship: string | null;
  primary_care_doctor: string | null;
  primary_care_doctor_phone: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  pinned_notes: string | null;
};

export type QrMedicationSnapshot = {
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  pharmacy: string | null;
};

export type QrMedicalDirectiveSnapshot = {
  category: 'advanced-directive' | 'dnr' | 'healthcare-poa' | 'polst-molst';
  label: string;
  available: boolean;
};

export type QrCardRecord = {
  profile_id: string;
  elder_name: string;
  emergency_token: string;
  emergency_path: string;
  qr_url: string;
  last_updated: string;
  visibility: QrVisibility;
  emergency_preferences: QrEmergencyPreferences;
  profile: QrProfileSnapshot;
  medications: QrMedicationSnapshot[];
  medical_directives: QrMedicalDirectiveSnapshot[];
};

export type QrEmergencyCardRecord = {
  elder_name: string;
  last_updated: string;
  visibility: QrVisibility;
  emergency_preferences: QrEmergencyPreferences;
  profile: QrProfileSnapshot;
  medications: QrMedicationSnapshot[];
  medical_directives: QrMedicalDirectiveSnapshot[];
};

export type QrTokenResponse = {
  emergency_token: string;
  emergency_path: string;
  qr_url: string;
};
