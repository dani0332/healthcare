import { DailyCheckinEntity } from './entities/daily-checkin.entity';

export function mapDailyCheckinEntity(entity: DailyCheckinEntity & { profile?: { fullName?: string | null } | null }) {
  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    checkinDate: entity.checkinDate,
    feelingScore: entity.feelingScore,
    medicationsTaken: entity.medicationsTaken,
    appetite: entity.appetite,
    sleepQuality: entity.sleepQuality,
    mood: entity.mood,
    notes: entity.notes,
    loggedById: entity.loggedById,
    loggedByName: entity.loggedByName,
  };
}
