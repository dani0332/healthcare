export type AppointmentOverviewStatus = 'upcoming' | 'completed';

export type AppointmentOverviewItem = {
  id: string;
  doctorName: string;
  specialty: string;
  clinic: string;
  dateLabel: string;
  timeLabel: string;
  status: AppointmentOverviewStatus;
  caregiverName: string;
  avatarClassName: string;
};

export type PreviousVisitItem = {
  id: string;
  dateLabel: string;
  doctorName: string;
  specialty: string;
  clinic: string;
  status: AppointmentOverviewStatus;
};

export const appointmentsOverviewData = {
  upcomingAppointments: [
    {
      id: 'michael-brown',
      doctorName: 'Dr. Michael Brown',
      specialty: 'Cardiologist',
      clinic: 'Heart Clinic',
      dateLabel: 'Mon, Aug 3, 2026',
      timeLabel: '10:30 AM',
      status: 'upcoming',
      caregiverName: 'Sarah Johnson',
      avatarClassName: 'bg-[#D9C9B8]',
    },
    {
      id: 'sarah-wilson',
      doctorName: 'Dr. Sarah Wilson',
      specialty: 'Eye Specialist',
      clinic: 'Vision Care Center',
      dateLabel: 'Mon, Aug 3, 2026',
      timeLabel: '10:30 AM',
      status: 'upcoming',
      caregiverName: 'Sarah Johnson',
      avatarClassName: 'bg-[#D6E8E0]',
    },
    {
      id: 'david-lee',
      doctorName: 'Dr. David Lee',
      specialty: 'Neurologist',
      clinic: 'Neuro Center',
      dateLabel: 'Mon, Aug 3, 2026',
      timeLabel: '10:30 AM',
      status: 'upcoming',
      caregiverName: 'Sarah Johnson',
      avatarClassName: 'bg-[#D9E2EA]',
    },
  ] satisfies AppointmentOverviewItem[],
  nextAppointment: {
    doctorName: 'Dr. Michael Brown',
    specialty: 'Cardiologist',
    clinic: 'Heart Clinic',
    dateLabel: 'Tomorrow, Aug 3, 2026',
    timeLabel: '10:30 AM',
    caregiverName: 'Sarah Johnson',
    avatarClassName: 'bg-[#D9C9B8]',
  },
  checklist: [
    'Insurance Card',
    'Pervious Reports',
    'Medication List',
    'Whellchait ( if needed )',
  ],
  familyNotes: [
    'Discuss blood pressure medicine.',
    'Bring recent MRI report',
  ],
  previousVisits: [
    {
      id: 'previous-sarah-wilson',
      dateLabel: 'Mon, Aug 3, 2026',
      doctorName: 'Dr. Sarah Wilson',
      specialty: 'Eye Specialist',
      clinic: 'Heart Clinic',
      status: 'completed',
    },
    {
      id: 'previous-david-lee',
      dateLabel: 'Mon, Aug 3, 2026',
      doctorName: 'Dr. David Lee',
      specialty: 'Neurologist',
      clinic: 'Heart Clinic',
      status: 'completed',
    },
    {
      id: 'previous-michael-brown',
      dateLabel: 'Mon, Aug 3, 2026',
      doctorName: 'Dr. Michael Brown',
      specialty: 'Cardiologist',
      clinic: 'Heart Clinic',
      status: 'completed',
    },
    {
      id: 'previous-caregiver',
      dateLabel: 'Mon, Aug 3, 2026',
      doctorName: 'Assigned Caregiver',
      specialty: 'Sarah Johnson',
      clinic: 'Heart Clinic',
      status: 'completed',
    },
  ] satisfies PreviousVisitItem[],
} as const;
