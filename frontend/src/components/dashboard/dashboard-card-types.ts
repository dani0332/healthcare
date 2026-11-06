export type TaskStatus = 'Pending' | 'Missed' | 'Completed' | 'Skipped';
export type MedicationStatus = 'Due' | 'Missed';

export type DashboardTask = {
  id: string;
  medicationId?: string;
  /** The day the dose falls on, written as the Appointments card writes it. */
  date?: string;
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
  status: 'Confirmed' | 'Scheduled' | 'Care task';
  /**
   * Which list the row came from.
   *
   * The Upcoming card carries care tasks as well as visits, and the two are not
   * interchangeable: a task links to the task, a visit links to the appointment, and showing
   * a task with a Confirmed badge would read as an arrangement with a clinic.
   */
  kind?: 'appointment' | 'task';
};
