import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { QrVisibilityEntity } from './entities/qr-visibility.entity';

export type QrVisibilityResponse = {
  show_age: boolean;
  show_date_of_birth: boolean;
  show_blood_type: boolean;
  show_medical_conditions: boolean;
  show_allergies: boolean;
  show_medications: boolean;
  show_prescribing_doctors: boolean;
  show_pharmacy: boolean;
  show_emergency_contact_name: boolean;
  show_emergency_contact_phone: boolean;
  show_primary_care_doctor: boolean;
  show_insurance: boolean;
  show_pinned_notes: boolean;
};

export type QrProfileSnapshotResponse = {
  full_name: string;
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

export type QrCardResponse = {
  profile_id: string;
  elder_name: string;
  emergency_token: string;
  emergency_path: string;
  qr_url: string;
  last_updated: string;
  visibility: QrVisibilityResponse;
  profile: QrProfileSnapshotResponse;
  medications: QrMedicationSnapshotResponse[];
};

export type QrEmergencyCardResponse = {
  profile_id: string;
  elder_name: string;
  last_updated: string;
  visibility: QrVisibilityResponse;
  profile: QrProfileSnapshotResponse;
  medications: QrMedicationSnapshotResponse[];
};

export function mapQrVisibility(entity: QrVisibilityEntity): QrVisibilityResponse {
  return {
    show_age: entity.showAge,
    show_date_of_birth: entity.showDateOfBirth,
    show_blood_type: entity.showBloodType,
    show_medical_conditions: entity.showMedicalConditions,
    show_allergies: entity.showAllergies,
    show_medications: entity.showMedications,
    show_prescribing_doctors: entity.showPrescribingDoctors,
    show_pharmacy: entity.showPharmacy,
    show_emergency_contact_name: entity.showEmergencyContactName,
    show_emergency_contact_phone: entity.showEmergencyContactPhone,
    show_primary_care_doctor: entity.showPrimaryCareDoctor,
    show_insurance: entity.showInsurance,
    show_pinned_notes: entity.showPinnedNotes,
  };
}

export function mapQrProfileSnapshot(profile: CareProfileEntity): QrProfileSnapshotResponse {
  return {
    full_name: profile.fullName,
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

export function mapQrMedicationSnapshot(medication: MedicationEntity): QrMedicationSnapshotResponse {
  return {
    name: medication.name,
    dosage: medication.dosage,
    frequency: medication.frequency,
    prescribing_doctor: medication.prescribingDoctor,
    pharmacy: medication.pharmacy,
  };
}
