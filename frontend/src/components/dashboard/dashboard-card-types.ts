export type TaskStatus = 'Pending' | 'Missed' | 'Completed' | 'Skipped';
export type MedicationStatus = 'Due' | 'Missed';

export type DashboardTask = {
  id: string;
  medicationId?: string;
  time: string;
  title: string;
  detail: string;
  icon: string;
  status: TaskStatus;
  medicationStatus?: MedicationStatus;
};

export type DashboardAppointment = {
  id?: string;
  date?: string;
  time: string;
  title: string;
  detail: string;
  location: string;
  status: 'Confirmed' | 'Scheduled';
};
