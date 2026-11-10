import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { DocumentCategory } from '../shared/enums/domain.enums';
import { QrVisibilityEntity } from './entities/qr-visibility.entity';
import { QR_VISIBILITY_DEFAULTS } from './qr.constants';

export type QrVisibilityResponse = {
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

export type QrEmergencyContactResponse = {
  name: string;
  phone: string;
  relationship: string | null;
  /** Whether this contact is published on the LunaTag. */
  show_on_tag: boolean;
};

export type QrEmergencyPreferencesResponse = {
  preferred_hospital_name: string | null;
  preferred_hospital_location: string | null;
  language: string | null;
  emergency_contacts: QrEmergencyContactResponse[];
};

export type QrProfileSnapshotResponse = {
  full_name: string;
  /**
   * The care recipient's photo, for the owner's own LunaTag page.
   *
   * Absent from the public snapshot below on purpose: the emergency card is readable by
   * anyone holding the link, and a photograph is not something to add to that without being
   * asked. Null when no photo has been uploaded, which is what makes the initials fallback
   * necessary rather than decorative.
   */
  photo_url: string | null;
  /** 'male' | 'female' | 'other' | 'prefer_not_to_say', as stored on the profile. */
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

export type QrMedicationSnapshotResponse = {
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  pharmacy: string | null;
};

export type QrMedicalDirectiveSnapshotResponse = {
  category: DocumentCategory.ADVANCED_DIRECTIVE | DocumentCategory.DNR | DocumentCategory.HEALTHCARE_POA | DocumentCategory.POLST_MOLST;
  label: string;
  available: boolean;
};

export type QrCardResponse = {
  profile_id: string;
  elder_name: string;
  emergency_token: string;
  emergency_path: string;
  qr_url: string;
  last_updated: string;
  visibility: QrVisibilityResponse;
  emergency_preferences: QrEmergencyPreferencesResponse;
  profile: QrProfileSnapshotResponse;
  medications: QrMedicationSnapshotResponse[];
  medical_directives: QrMedicalDirectiveSnapshotResponse[];
};

export type QrEmergencyCardResponse = {
  elder_name: string;
  last_updated: string;
  visibility: QrVisibilityResponse;
  emergency_preferences: QrEmergencyPreferencesResponse;
  profile: QrProfileSnapshotResponse;
  medications: QrMedicationSnapshotResponse[];
  medical_directives: QrMedicalDirectiveSnapshotResponse[];
};

export const QR_MEDICAL_DIRECTIVE_TYPES: readonly Omit<QrMedicalDirectiveSnapshotResponse, 'available'>[] = [
  { category: DocumentCategory.ADVANCED_DIRECTIVE, label: 'Advanced Directive' },
  { category: DocumentCategory.DNR, label: 'Do-Not-Resuscitate (DNR)' },
  { category: DocumentCategory.HEALTHCARE_POA, label: 'Healthcare Power of Attorney (POA)' },
  { category: DocumentCategory.POLST_MOLST, label: 'Orders for Life-Sustaining Treatment (POLST/MOLST)' },
] as const;

export function mapQrMedicalDirectives(availableCategories: Set<DocumentCategory>): QrMedicalDirectiveSnapshotResponse[] {
  return QR_MEDICAL_DIRECTIVE_TYPES.map((directive) => ({
    ...directive,
    available: availableCategories.has(directive.category),
  }));
}

export function mapQrVisibility(entity: QrVisibilityEntity): QrVisibilityResponse {
  return {
    show_age: entity.showAge ?? QR_VISIBILITY_DEFAULTS.showAge,
    show_date_of_birth: entity.showDateOfBirth ?? QR_VISIBILITY_DEFAULTS.showDateOfBirth,
    show_blood_type: entity.showBloodType ?? QR_VISIBILITY_DEFAULTS.showBloodType,
    show_medical_conditions: entity.showMedicalConditions ?? QR_VISIBILITY_DEFAULTS.showMedicalConditions,
    show_allergies: entity.showAllergies ?? QR_VISIBILITY_DEFAULTS.showAllergies,
    show_medications: entity.showMedications ?? QR_VISIBILITY_DEFAULTS.showMedications,
    show_medical_directives: entity.showMedicalDirectives ?? QR_VISIBILITY_DEFAULTS.showMedicalDirectives,
    show_prescribing_doctors: entity.showPrescribingDoctors ?? QR_VISIBILITY_DEFAULTS.showPrescribingDoctors,
    show_pharmacy: entity.showPharmacy ?? QR_VISIBILITY_DEFAULTS.showPharmacy,
    show_emergency_contact_name: entity.showEmergencyContactName ?? QR_VISIBILITY_DEFAULTS.showEmergencyContactName,
    show_emergency_contact_phone: entity.showEmergencyContactPhone ?? QR_VISIBILITY_DEFAULTS.showEmergencyContactPhone,
    show_primary_care_doctor: entity.showPrimaryCareDoctor ?? QR_VISIBILITY_DEFAULTS.showPrimaryCareDoctor,
    show_insurance: entity.showInsurance ?? QR_VISIBILITY_DEFAULTS.showInsurance,
    show_pinned_notes: entity.showPinnedNotes ?? QR_VISIBILITY_DEFAULTS.showPinnedNotes,
    show_preferred_hospital: entity.showPreferredHospital ?? QR_VISIBILITY_DEFAULTS.showPreferredHospital,
    show_preferred_language: entity.showPreferredLanguage ?? QR_VISIBILITY_DEFAULTS.showPreferredLanguage,
    show_additional_emergency_contacts:
      entity.showAdditionalEmergencyContacts ?? QR_VISIBILITY_DEFAULTS.showAdditionalEmergencyContacts,
  };
}

export function mapQrEmergencyPreferences(profile: CareProfileEntity): QrEmergencyPreferencesResponse {
  const contacts = Array.isArray(profile.additionalEmergencyContacts) ? profile.additionalEmergencyContacts : [];

  return {
    preferred_hospital_name: profile.preferredHospitalName,
    preferred_hospital_location: profile.preferredHospitalLocation,
    language: profile.preferredLanguage,
    emergency_contacts: contacts
      .filter((contact) => contact && typeof contact.name === 'string')
      .map((contact) => ({
        name: contact.name,
        phone: typeof contact.phone === 'string' ? contact.phone : '',
        relationship: contact.relationship ?? null,
        // Absent means visible, so a contact stored before the flag existed keeps showing.
        show_on_tag: contact.showOnTag !== false,
      })),
  };
}

export function mapPublicQrEmergencyPreferences(
  profile: CareProfileEntity,
  visibility: QrVisibilityEntity,
): QrEmergencyPreferencesResponse {
  const preferences = mapQrEmergencyPreferences(profile);

  return {
    preferred_hospital_name: visibility.showPreferredHospital ? preferences.preferred_hospital_name : null,
    preferred_hospital_location: visibility.showPreferredHospital ? preferences.preferred_hospital_location : null,
    language: visibility.showPreferredLanguage ? preferences.language : null,
    // Two gates, and both have to be open: the profile-wide switch, and the contact's own.
    // The per-contact flag is what makes "hide this one number" possible without hiding the
    // rest, which is how the LunaTag panel now presents them.
    emergency_contacts: visibility.showAdditionalEmergencyContacts
      ? preferences.emergency_contacts.filter((contact) => contact.show_on_tag)
      : [],
  };
}

export function mapQrProfileSnapshot(
  profile: CareProfileEntity,
  photoStorage?: { buildImageUrl: (key: string) => string | null },
): QrProfileSnapshotResponse {
  return {
    full_name: profile.fullName,
    // Built from the stored key on every read, the same way the profile pages do it, so
    // changing the picture is reflected here with nothing to invalidate.
    photo_url: profile.photoKey ? (photoStorage?.buildImageUrl(profile.photoKey) ?? null) : null,
    gender: profile.gender ?? null,
    age: calculateAge(profile.dateOfBirth),
    date_of_birth: profile.dateOfBirth,
    blood_type: profile.bloodType === 'unknown' ? null : profile.bloodType,
    medical_conditions: profile.medicalConditions ?? [],
    allergies: profile.allergies ?? [],
    emergency_contact_name: profile.emergencyContactName,
    emergency_contact_phone: profile.emergencyContactPhone,
    emergency_contact_relationship: profile.emergencyContactRelationship,
    primary_care_doctor: profile.primaryCareDoctor,
    primary_care_doctor_phone: profile.primaryCareDoctorPhone,
    insurance_provider: profile.insuranceProvider,
    insurance_policy_number: profile.insurancePolicyNumber,
    pinned_notes: profile.pinnedNotes,
  };
}

export function mapPublicQrProfileSnapshot(
  profile: CareProfileEntity,
  visibility: QrVisibilityEntity,
): QrProfileSnapshotResponse {
  return {
    full_name: profile.fullName,
    // Never on the public card: the emergency link is a bearer credential, and a photograph
    // of the care recipient is not something to put behind it uninvited.
    photo_url: null,
    gender: null,
    age: visibility.showAge ? calculateAge(profile.dateOfBirth) : null,
    date_of_birth: visibility.showDateOfBirth ? profile.dateOfBirth : null,
    blood_type: visibility.showBloodType && profile.bloodType !== 'unknown' ? profile.bloodType : null,
    medical_conditions: visibility.showMedicalConditions ? (profile.medicalConditions ?? []) : [],
    allergies: visibility.showAllergies ? (profile.allergies ?? []) : [],
    emergency_contact_name: visibility.showEmergencyContactName ? profile.emergencyContactName : null,
    emergency_contact_phone: visibility.showEmergencyContactPhone ? profile.emergencyContactPhone : null,
    emergency_contact_relationship: visibility.showEmergencyContactName ? profile.emergencyContactRelationship : null,
    primary_care_doctor: visibility.showPrimaryCareDoctor ? profile.primaryCareDoctor : null,
    primary_care_doctor_phone: visibility.showPrimaryCareDoctor ? profile.primaryCareDoctorPhone : null,
    insurance_provider: visibility.showInsurance ? profile.insuranceProvider : null,
    insurance_policy_number: visibility.showInsurance ? profile.insurancePolicyNumber : null,
    pinned_notes: visibility.showPinnedNotes ? profile.pinnedNotes : null,
  };
}

export function mapPublicQrMedicationSnapshot(
  medication: MedicationEntity,
  visibility: QrVisibilityEntity,
): QrMedicationSnapshotResponse {
  return {
    name: medication.name,
    dosage: medication.dosage,
    frequency: medication.frequency,
    prescribing_doctor: visibility.showPrescribingDoctors ? medication.prescribingDoctor : null,
    pharmacy: visibility.showPharmacy ? medication.pharmacy : null,
  };
}

function calculateAge(dateOfBirth: string | null) {
  if (!dateOfBirth) {
    return null;
  }

  const birthDate = new Date(`${dateOfBirth}T00:00:00.000Z`);
  if (Number.isNaN(birthDate.getTime())) {
    return null;
  }

  const today = new Date();
  let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
  const hasNotHadBirthday =
    today.getUTCMonth() < birthDate.getUTCMonth() ||
    (today.getUTCMonth() === birthDate.getUTCMonth() && today.getUTCDate() < birthDate.getUTCDate());

  if (hasNotHadBirthday) {
    age -= 1;
  }

  return age;
}

export function mapQrMedicationSnapshot(medication: MedicationEntity): QrMedicationSnapshotResponse {
  return {
    name: medication.name,
    dosage: medication.dosage,
    frequency: medication.frequency,
    prescribing_doctor: medication.prescribingDoctor,
    pharmacy: medication.pharmacy,
  };
}
