import type { DashboardAppointment, DashboardTask } from './dashboard-card-types';

export const dashboardMockData = {
  currentStatus: {
    summary: 'is stable.',
    detail: '1 appointment and 2 medications due today.',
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
  tasks: [
    { id: 'metformin', time: '8:00 AM', title: 'Metformin 500mg', detail: '1 tablet after breakfast', icon: 'medication-green.svg', status: 'Completed' },
    { id: 'blood-pressure', time: '9:00 AM', title: 'Check morning blood pressure', detail: '', icon: 'status-check.svg', status: 'Completed' },
    { id: 'amlodipine', time: '12:00 PM', title: 'Amlodipine 5mg', detail: '1 tablet after lunch', icon: 'medication-red.svg', status: 'Pending' },
    { id: 'insulin', time: '2:30 PM', title: 'Insulin Injection', detail: 'As prescribed by doctor', icon: 'medication-blue.svg', status: 'Pending' },
    { id: 'evening', time: '6:00 PM', title: 'Evening medication', detail: '', icon: 'status-check.svg', status: 'Pending' },
  ] satisfies DashboardTask[],
};
