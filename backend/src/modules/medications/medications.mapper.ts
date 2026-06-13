import { MedicationEntity } from './entities/medication.entity';

export function mapMedicationEntity(entity: MedicationEntity & { profile?: { fullName?: string | null } | null }) {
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
    refillsRemaining: entity.refillsRemaining,
    uses: entity.uses,
    sideEffects: entity.sideEffects,
    notes: entity.notes,
    isActive: entity.isActive,
    needsReview: entity.needsReview,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}
