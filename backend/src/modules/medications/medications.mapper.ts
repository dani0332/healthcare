import { S3StorageService } from '../storage/storage.service';
import { MedicationEntity } from './entities/medication.entity';

export function mapMedicationEntity(
  entity: MedicationEntity & { profile?: { fullName?: string | null } | null },
  storageService?: S3StorageService,
) {
  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    name: entity.name,
    dosage: entity.dosage,
    frequency: entity.frequency,
    prescribingDoctor: entity.prescribingDoctor,
    pharmacy: entity.pharmacy,
    refillDate: entity.refillDate,
    startDate: entity.startDate,
    endDate: entity.endDate,
    refillsRemaining: entity.refillsRemaining,
    prescriptionNumber: entity.prescriptionNumber,
    uses: entity.uses,
    sideEffects: entity.sideEffects,
    notes: entity.notes,
    attachmentName: entity.attachmentFilename,
    attachmentMimeType: entity.attachmentMimeType,
    attachmentSize: entity.attachmentSize ? Number(entity.attachmentSize) : null,
    attachmentUrl: entity.attachmentKey && storageService?.isConfigured() ? storageService.buildPrivateImageUrl(entity.attachmentKey) : null,
    isActive: entity.isActive,
    needsReview: entity.needsReview,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}
