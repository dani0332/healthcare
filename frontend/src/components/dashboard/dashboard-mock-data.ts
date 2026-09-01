import type { DashboardAppointment } from './dashboard-card-types';

export const dashboardMockData = {
  currentStatus: {
    summary: 'Let’s stay on top of your medications today.',
    detail: '1 Appointment and\n2 Medications due today.',
    appointmentTime: '11:30 AM',
    medicationCount: 2,
  },
  lastVitals: {
    recordedAgo: '2 hrs ago',
    label: 'High Blood Pressure',
    value: '128/82 mmHg',
    detail: 'Above normal range',
  },
  appointments: [
    { time: '11:30 AM', title: 'Dr. Michael Brown', detail: 'Cardiology follow-up', location: 'Heart Clinic', status: 'Confirmed' },
    { date: 'May 20', time: '8:00 AM', title: 'Lab Blood Test', detail: 'Fasting glucose & HbA1c', location: 'City Lab', status: 'Scheduled' },
  ] satisfies DashboardAppointment[],
};
