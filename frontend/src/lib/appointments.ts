import { ApiError, getApiErrorMessage as readRequestError } from './api-client';
import { formatDisplayDateTime } from './date';
import type { Appointment } from '@/types/appointments';

export type AppointmentTimingTone = 'past' | 'today' | 'soon' | 'future';

export function buildAppointmentTimestamp(date: string, time: string) {
  const trimmedDate = date.trim();
  const trimmedTime = time.trim();

  if (!trimmedDate || !trimmedTime) {
    return null;
  }

  const combined = new Date(`${trimmedDate}T${trimmedTime}`);
  if (Number.isNaN(combined.getTime())) {
    return null;
  }

  return combined.toISOString();
}

export function splitAppointmentTimestamp(timestamp: string | null | undefined) {
  if (!timestamp) {
    return { date: '', time: '' };
  }

  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return { date: '', time: '' };
  }

  const year = parsed.getFullYear();
  const month = `${parsed.getMonth() + 1}`.padStart(2, '0');
  const day = `${parsed.getDate()}`.padStart(2, '0');
  const hours = `${parsed.getHours()}`.padStart(2, '0');
  const minutes = `${parsed.getMinutes()}`.padStart(2, '0');

  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}

export function getAppointmentTimingTone(appointmentDate: string): AppointmentTimingTone {
  const appointment = new Date(appointmentDate);
  if (Number.isNaN(appointment.getTime())) {
    return 'future';
  }

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const inSevenDays = new Date(now);
  inSevenDays.setDate(inSevenDays.getDate() + 7);

  if (appointment.getTime() < now.getTime()) {
    return 'past';
  }

  if (appointment >= startOfToday && appointment < startOfTomorrow) {
    return 'today';
  }

  if (appointment <= inSevenDays) {
    return 'soon';
  }

  return 'future';
}

export function getAppointmentTimingLabel(appointmentDate: string) {
  switch (getAppointmentTimingTone(appointmentDate)) {
    case 'past':
      return 'Past appointment';
    case 'today':
      return 'Today';
    case 'soon':
      return 'Next 7 days';
    default:
      return 'Upcoming';
  }
}

export function getAppointmentTimingClasses(appointmentDate: string) {
  switch (getAppointmentTimingTone(appointmentDate)) {
    case 'past':
      return 'bg-[#f1efe9] text-[#6e6256] border border-[#e6ddd3]';
    case 'today':
      return 'bg-[#fdf0e8] text-[#8b4a24] border border-[#f2a97e]/25';
    case 'soon':
      return 'bg-[#ebf4ee] text-[#4a7a5c] border border-[#7bae8a]/20';
    default:
      return 'bg-[#eef2fb] text-[#46628f] border border-[#d6deee]';
  }
}

export function formatAppointmentMeta(appointment: Pick<Appointment, 'doctorName' | 'specialty' | 'location'>) {
  return [appointment.doctorName, appointment.specialty, appointment.location].filter(Boolean).join(' · ') || 'Details not set';
}

export function formatAppointmentWhen(value: string) {
  return formatDisplayDateTime(value);
}

export function getAppointmentErrorMessage(error: unknown, fallback = 'Something went wrong with this appointment request.') {
  if (error instanceof ApiError) {
    return error.message;
  }

  return readRequestError(error, fallback);
}
