import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { SymptomJournalEntryEntity } from './entities/symptom-journal-entry.entity';

export function mapSymptomJournalEntry(
  entity: SymptomJournalEntryEntity & { profile?: { fullName?: string | null } | null },
  cloudinaryService: CloudinaryService,
) {
  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    symptom: entity.symptom,
    severity: entity.severity,
    duration: entity.duration,
    notes: entity.notes,
    occurredAt: entity.occurredAt.toISOString(),
    photoPath: entity.photoKey,
    photoUrl: entity.photoKey ? cloudinaryService.buildPrivateImageUrl(entity.photoKey) : null,
    loggedById: entity.loggedById,
    loggedByName: entity.loggedByName,
    createdAt: entity.createdAt.toISOString(),
  };
}
