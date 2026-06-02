import { AppointmentEntity } from './entities/appointment.entity';

export function mapAppointmentEntity(entity: AppointmentEntity & { profile?: { fullName?: string | null } | null }) {
  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    title: entity.title,
    doctorName: entity.doctorName,
    specialty: entity.specialty,
    location: entity.location,
    appointmentDate: entity.appointmentDate.toISOString(),
    notes: entity.notes,
    reminderSent: entity.reminderSent,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
