import { AppointmentEntity } from './entities/appointment.entity';
import { S3StorageService } from '../storage/storage.service';

export function mapAppointmentEntity(
  entity: AppointmentEntity & { profile?: { fullName?: string | null } | null },
  storageService?: S3StorageService,
) {
  const appointmentDate = entity.appointmentDate.toISOString();
  const localYear = entity.appointmentDate.getFullYear();
  const localMonth = `${entity.appointmentDate.getMonth() + 1}`.padStart(2, '0');
  const localDay = `${entity.appointmentDate.getDate()}`.padStart(2, '0');
  const localHours = `${entity.appointmentDate.getHours()}`.padStart(2, '0');
  const localMinutes = `${entity.appointmentDate.getMinutes()}`.padStart(2, '0');

  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    title: entity.title,
    doctorName: entity.doctorName,
    specialty: entity.specialty,
    specialtyId: entity.specialtyId,
    location: entity.location,
    appointmentDate,
    appointmentDay: `${localYear}-${localMonth}-${localDay}`,
    // Exposed so the app can offer "delete this one" against "delete this and later"; a
    // series the client cannot see is one it cannot let anybody manage.
    seriesId: entity.seriesId ?? null,
    detachedFromSeries: entity.detachedFromSeries ?? false,
    appointmentTime: `${localHours}:${localMinutes}`,
    notes: entity.notes,
    reminderSent: entity.reminderSent,
    status: entity.status,
    attachmentName: entity.attachmentFilename,
    attachmentMimeType: entity.attachmentMimeType,
    attachmentSize: entity.attachmentSize ? Number(entity.attachmentSize) : null,
    attachmentUrl: entity.attachmentKey && storageService?.isConfigured() ? storageService.buildPrivateImageUrl(entity.attachmentKey) : null,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
