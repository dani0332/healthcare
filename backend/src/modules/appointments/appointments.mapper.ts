import { AppointmentEntity } from './entities/appointment.entity';

export function mapAppointmentEntity(entity: AppointmentEntity & { profile?: { fullName?: string | null } | null }) {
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
    appointmentTime: `${localHours}:${localMinutes}`,
    notes: entity.notes,
    reminderSent: entity.reminderSent,
    status: entity.status,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
