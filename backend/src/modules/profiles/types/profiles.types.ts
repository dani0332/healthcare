import { BloodType, CareProfileGender, CareProfileRelationship, CareSituation, CircleMemberRole } from '../../shared/enums/domain.enums';

export interface CareProfileEmergencyContact {
  name: string;
  phone: string;
  relationship: string | null;
}

export interface CareProfileResponse {
  id: string;
  ownerId: string;
  accessRole: CircleMemberRole;
  canEdit: boolean;
  canManageCircle: boolean;
  fullName: string;
  /** Parked by a downgrade: readable and exportable, not editable. */
  isArchived: boolean;
  archivedAt: string | null;
  isSelf: boolean;
  relationship: CareProfileRelationship;
  gender: CareProfileGender;
  dateOfBirth: string | null;
  bloodType: BloodType;
  medicalConditions: string[];
  allergies: string[];
  notes: string | null;
  zipCode: string | null;
  careSituation: CareSituation;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelationship: string | null;
  preferredHospitalName: string | null;
  preferredHospitalLocation: string | null;
  preferredLanguage: string | null;
  additionalEmergencyContacts: CareProfileEmergencyContact[];
  primaryCareDoctor: string | null;
  primaryCareDoctorPhone: string | null;
  insuranceProvider: string | null;
  insurancePolicyNumber: string | null;
  pinnedNotes: string | null;
  photoUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfileAuditContext {
  userId: string;
  userEmail: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface UploadProfilePhotoResult {
  publicId: string;
  secureUrl: string;
  bytes: number;
  width?: number;
  height?: number;
}
