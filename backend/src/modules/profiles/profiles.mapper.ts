import { CareProfileEntity } from './entities/care-profile.entity';
import { S3StorageService } from '../storage/storage.service';
import { CareProfileResponse } from './types/profiles.types';
import { CircleMemberRole } from '../shared/enums/domain.enums';

function normalizeArray(values: string[] | null | undefined) {
  return (values ?? []).map((value) => value.trim()).filter((value) => value.length > 0);
}

function normalizeEmergencyContacts(values: CareProfileEntity['additionalEmergencyContacts']) {
  return (Array.isArray(values) ? values : [])
    .map((contact) => ({
      name: contact.name?.trim() ?? '',
      phone: contact.phone?.trim() ?? '',
      relationship: contact.relationship?.trim() || null,
      // Absent means visible: contacts stored before the flag existed were on the tag.
      showOnTag: contact.showOnTag !== false,
    }))
    .filter((contact) => contact.name || contact.phone);
}

export function mapCareProfileEntity(
  profile: CareProfileEntity,
  photoStorage?: S3StorageService,
  access?: { role?: CircleMemberRole; canEdit?: boolean; canManageCircle?: boolean },
): CareProfileResponse {
  const photoUrl = profile.photoKey ? photoStorage?.buildImageUrl(profile.photoKey) ?? null : null;
  const accessRole = access?.role ?? CircleMemberRole.ADMIN;

  return {
    id: profile.id,
    ownerId: profile.ownerId,
    accessRole,
    canEdit: access?.canEdit ?? true,
    canManageCircle: access?.canManageCircle ?? accessRole === CircleMemberRole.ADMIN,
    fullName: profile.fullName,
    /**
     * Parked by a downgrade: readable, exportable, and not editable.
     *
     * The client needs this on every profile it lists, not only on the one being viewed —
     * the profile switcher has to be able to mark them, or somebody opens one, finds every
     * button dead, and has no idea why.
     */
    isArchived: profile.archivedAt !== null,
    archivedAt: profile.archivedAt ? profile.archivedAt.toISOString() : null,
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
    preferredHospitalName: profile.preferredHospitalName,
    preferredHospitalLocation: profile.preferredHospitalLocation,
    preferredLanguage: profile.preferredLanguage,
    additionalEmergencyContacts: normalizeEmergencyContacts(profile.additionalEmergencyContacts),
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
