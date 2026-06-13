import { PreventiveCareEntity } from './entities/preventive-care.entity';

export function mapPreventiveCareEntity(entity: PreventiveCareEntity & { profile?: { fullName?: string | null } | null }) {
  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    careType: entity.careType,
    lastCompletedDate: entity.lastCompletedDate,
    recommendedIntervalMonths: entity.recommendedIntervalMonths,
    nextDueDate: entity.nextDueDate,
    providerName: entity.providerName,
    providerPhone: entity.providerPhone,
    providerAddress: entity.providerAddress,
    snoozedUntil: entity.snoozedUntil,
    notes: entity.notes,
    isActive: entity.isActive,
    isSeeded: entity.isSeeded,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
