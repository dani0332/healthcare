import { CareProfileEntity } from './entities/care-profile.entity';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CareProfileResponse } from './types/profiles.types';

function normalizeArray(values: string[] | null | undefined) {
  return (values ?? []).map((value) => value.trim()).filter((value) => value.length > 0);
}

export function mapCareProfileEntity(
  profile: CareProfileEntity,
  photoStorage?: CloudinaryService,
): CareProfileResponse {
  const photoUrl = profile.photoKey ? photoStorage?.buildImageUrl(profile.photoKey) ?? null : null;

  return {
    id: profile.id,
    ownerId: profile.ownerId,
    fullName: profile.fullName,
    isSelf: profile.isSelf,
    relationship: profile.relationship,
    gender: profile.gender,
    dateOfBirth: profile.dateOfBirth,
    bloodType: profile.bloodType,
    medicalConditions: normalizeArray(profile.medicalConditions),
    allergies: normalizeArray(profile.allergies),
    notes: profile.notes,
    zipCode: profile.zipCode,
    careSituation: profile.careSituation,
    emergencyContactName: profile.emergencyContactName,
    emergencyContactPhone: profile.emergencyContactPhone,
    emergencyContactRelationship: profile.emergencyContactRelationship,
    primaryCareDoctor: profile.primaryCareDoctor,
    primaryCareDoctorPhone: profile.primaryCareDoctorPhone,
    insuranceProvider: profile.insuranceProvider,
    insurancePolicyNumber: profile.insurancePolicyNumber,
    pinnedNotes: profile.pinnedNotes,
    photoUrl,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
