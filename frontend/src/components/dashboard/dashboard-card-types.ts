export type TaskStatus = 'Taken' | 'Due' | 'Pending';

export type DashboardTask = {
  id: string;
  time: string;
  title: string;
  detail: string;
  icon: string;
  status: TaskStatus;
};

export type DashboardAppointment = {
  date?: string;
  time: string;
  title: string;
  detail: string;
  location: string;
  status: 'Confirmed' | 'Scheduled';
};
