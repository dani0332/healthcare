import { AppointmentEntity } from './entities/appointment.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { S3StorageService } from '../storage/storage.service';

/**
 * Enough of the attached contact to act on without a second request.
 *
 * The appointment page needs a name to show and a number to call; everything else about the
 * contact stays on the contacts page. Each role that can see an appointment can already see
 * the profile's contacts, so this discloses nothing the viewer did not already have.
 */
function mapAppointmentContact(contact: ContactEntity | null | undefined) {
  if (!contact) return null;

  const name = [contact.firstName, contact.lastName].map((part) => part?.trim()).filter(Boolean).join(' ');

  return {
    id: contact.id,
    name: name || contact.organization?.trim() || 'Contact',
    organization: contact.organization,
    title: contact.title,
    phone: contact.phone,
    email: contact.email,
    category: contact.category,
  };
}

/**
 * Who in the care circle is taking this appointment.
 *
 * Name and email only. The membership row also carries invitation tokens and role ids, none
 * of which the appointment screen has any use for.
 */
function mapAppointmentAssignee(member: CareCircleMemberEntity | null | undefined) {
  if (!member) return null;

  return {
    id: member.id,
    name: member.fullName?.trim() || member.email,
    email: member.email,
  };
}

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
    contactId: entity.contactId ?? null,
    contact: mapAppointmentContact(entity.contact),
    assignedMemberId: entity.assignedMemberId ?? null,
    assignedMember: mapAppointmentAssignee(entity.assignedMember),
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
