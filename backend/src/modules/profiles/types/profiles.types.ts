import { BloodType, CareProfileGender, CareProfileRelationship, CareSituation } from '../../shared/enums/domain.enums';

export interface CareProfileResponse {
  id: string;
  ownerId: string;
  fullName: string;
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
