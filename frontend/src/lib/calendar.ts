import { escapePrintableHtml, openPrintablePdf } from '@/lib/pdf-export';
import type { Appointment } from '@/types/appointments';

function formatAppointmentDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: value, time: 'Not set' };
  }

  return {
    date: date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    time: date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }),
  };
}

function statusLabel(status: Appointment['status']) {
  if (status === 'pending') return 'Pending';
  if (status === 'completed') return 'Completed';
  if (status === 'cancelled') return 'Cancelled';
  return 'Upcoming';
}

export function downloadAppointmentsCalendar(appointments: Appointment[], filename: string) {
  const rows = appointments
    .map((appointment) => {
      const when = formatAppointmentDate(appointment.appointmentDate);
      return `<tr><td>${escapePrintableHtml(when.date)}</td><td>${escapePrintableHtml(when.time)}</td><td>${escapePrintableHtml(appointment.title)}</td><td>${escapePrintableHtml(appointment.doctorName ?? 'Not set')}</td><td>${escapePrintableHtml(appointment.specialty ?? 'Not set')}</td><td>${escapePrintableHtml(appointment.location ?? 'Not set')}</td><td>${escapePrintableHtml(statusLabel(appointment.status))}</td></tr>`;
    })
    .join('');

  const generatedAt = new Date().toLocaleString();
  openPrintablePdf({
    title: filename || 'Appointments',
    heading: appointments.length === 1 ? appointments[0]?.title ?? 'Appointment' : 'Welluna appointments',
    meta: `Generated ${generatedAt}`,
    bodyHtml: `<p class="notice">Confirm appointment details with the provider.</p><table><thead><tr><th>Date</th><th>Time</th><th>Appointment</th><th>Doctor</th><th>Specialty</th><th>Location</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>`,
  });
}
