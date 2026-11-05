import type { ContactCategory } from './contacts';

export type AppointmentStatus = 'upcoming' | 'pending' | 'completed' | 'cancelled';

/**
 * The attached contact, as much of it as the appointment pages need.
 *
 * Sent with the appointment rather than fetched separately so a list of twenty visits is
 * still one request.
 */
/**
 * Who in the care circle is taking the appointment.
 *
 * A care circle membership, not a user: whoever is going has to have access to this care
 * profile, and membership is what records that.
 */
export type AppointmentAssignee = {
  id: string;
  name: string;
  email: string;
};

export type AppointmentContact = {
  id: string;
  name: string;
  organization: string | null;
  title: string | null;
  phone: string | null;
  email: string | null;
  category: ContactCategory;
};

export type Appointment = {
  id: string;
  profileId: string;
  profileName: string | null;
  title: string;
  doctorName: string | null;
  specialty: string | null;
  specialtyId: string | null;
  location: string | null;
  contactId: string | null;
  contact: AppointmentContact | null;
  assignedMemberId: string | null;
  assignedMember: AppointmentAssignee | null;
  appointmentDate: string;
  appointmentDay?: string;
  /** Set when this appointment is one occurrence of a repeating series. */
  seriesId?: string | null;
  detachedFromSeries?: boolean;
  appointmentTime?: string;
  notes: string | null;
  reminderSent: boolean;
  status: AppointmentStatus;
  attachmentName: string | null;
  attachmentMimeType: string | null;
  attachmentSize: number | null;
  attachmentUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AppointmentCreateInput = {
  profileId: string;
  title: string;
  doctorName?: string;
  specialty?: string;
  specialtyId?: string;
  location?: string;
  /** A contact linked to the same care profile. `null` clears it. */
  contactId?: string | null;
  /** An active member of the same care profile's circle. `null` unassigns it. */
  assignedMemberId?: string | null;
  appointmentDate: string;
  appointmentTime?: string;
  notes?: string;
  status?: AppointmentStatus;
  /** Omit for a one-off appointment. */
  recurrence?: AppointmentRecurrence;
};

export type AppointmentRecurrence = {
  frequency: 'daily' | 'weekly' | 'monthly';
  /** Every N of `frequency`. 2 with 'weekly' is fortnightly. */
  interval?: number;
  /** Total appointments including the first. Send this or `until`, never both. */
  count?: number;
  /** Inclusive end date. Send this or `count`, never both. */
  until?: string;
};

export type AppointmentUpdateInput = Partial<AppointmentCreateInput>;

export type AppointmentQuery = {
  profileId?: string;
  from?: string;
  to?: string;
};

export type UpcomingAppointmentQuery = {
  profileId?: string;
  from?: string;
  to?: string;
  limit?: number;
};
