import type { Appointment } from '@/types/appointments';
import { toast } from 'sonner';

const DEFAULT_APPOINTMENT_DURATION_MS = 60 * 60 * 1000;

function escapeIcsText(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsDate(value: Date) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function foldIcsLine(line: string) {
  const chunks = line.match(/.{1,73}/gu) ?? [''];
  return chunks.map((chunk, index) => `${index === 0 ? '' : ' '}${chunk}`).join('\r\n');
}

function appointmentStatus(status: Appointment['status']) {
  if (status === 'cancelled') return 'CANCELLED';
  if (status === 'pending') return 'TENTATIVE';
  return 'CONFIRMED';
}

function buildEvent(appointment: Appointment, generatedAt: Date) {
  const startsAt = new Date(appointment.appointmentDate);
  if (Number.isNaN(startsAt.getTime())) return null;

  const endsAt = new Date(startsAt.getTime() + DEFAULT_APPOINTMENT_DURATION_MS);
  const description = [
    appointment.doctorName ? `Doctor: ${appointment.doctorName}` : null,
    appointment.specialty ? `Specialty: ${appointment.specialty}` : null,
    'Created from Welluna. Confirm appointment details with the provider.',
  ].filter(Boolean).join('\n');

  return [
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(appointment.id)}@Welluna`,
    `DTSTAMP:${formatIcsDate(generatedAt)}`,
    `DTSTART:${formatIcsDate(startsAt)}`,
    `DTEND:${formatIcsDate(endsAt)}`,
    `SUMMARY:${escapeIcsText(appointment.title)}`,
    appointment.location ? `LOCATION:${escapeIcsText(appointment.location)}` : null,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `STATUS:${appointmentStatus(appointment.status)}`,
    'END:VEVENT',
  ].filter((line): line is string => Boolean(line));
}

export function buildAppointmentsCalendar(appointments: Appointment[]) {
  const generatedAt = new Date();
  const events = appointments
    .map((appointment) => buildEvent(appointment, generatedAt))
    .filter((event): event is string[] => Boolean(event));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Welluna//Appointments//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Welluna Appointments',
    ...events.flat(),
    'END:VCALENDAR',
  ];

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function downloadAppointmentsCalendar(appointments: Appointment[], filename: string) {
  const calendar = buildAppointmentsCalendar(appointments);
  const blob = new Blob([calendar], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'appointments'}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  toast.success('Calendar file downloaded.', {
    description: 'Import it into Google Calendar, Outlook, or Apple Calendar.',
  });
}
