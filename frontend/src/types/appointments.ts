export type AppointmentStatus = 'upcoming' | 'pending' | 'completed' | 'cancelled';

export type Appointment = {
  id: string;
  profileId: string;
  profileName: string | null;
  title: string;
  doctorName: string | null;
  specialty: string | null;
  specialtyId: string | null;
  location: string | null;
  appointmentDate: string;
  appointmentDay?: string;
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
  appointmentDate: string;
  appointmentTime?: string;
  notes?: string;
  status?: AppointmentStatus;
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
