'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { formatAppointmentMeta, formatAppointmentWhen, getAppointmentErrorMessage, getAppointmentTimingClasses, getAppointmentTimingLabel } from '@/lib/appointments';
import { formatDisplayDate } from '@/lib/date';
import { downloadAppointmentsCalendar } from '@/lib/calendar';
import { appointmentRoutes } from '@/lib/routes';
import { useDeleteAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment } from '@/types/appointments';

const statusLabel = {
  upcoming: 'Upcoming',
  pending: 'Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
} as const;

const statusClass = {
  upcoming: 'bg-[#EBF4EE] text-[#2D6A4F]',
  pending: 'bg-[#FDF4E3] text-[#854F0B]',
  completed: 'bg-[#F0EEF8] text-[#4A3D7A]',
  cancelled: 'bg-[#F3EEE8] text-[#8A6D66]',
} as const;

type Props = {
  appointment: Appointment;
};

export function AppointmentDetailView({ appointment }: Props) {
  const router = useRouter();
  const [deleteAppointment, deleteState] = useDeleteAppointmentMutation();

  async function handleDeleteAppointment() {
    if (!window.confirm('Delete this appointment? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteAppointment(appointment.id).unwrap();
      toast.success('Appointment deleted.');
      router.push(appointmentRoutes.list);
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not delete this appointment.'));
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Appointment overview</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              {appointment.title}
            </h1>
            <p className="mt-2 text-sm font-medium text-[#4A7A5C]">{formatAppointmentWhen(appointment.appointmentDate)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[appointment.status]}`}>
                {statusLabel[appointment.status]}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getAppointmentTimingClasses(appointment.appointmentDate)}`}>
                {getAppointmentTimingLabel(appointment.appointmentDate)}
              </span>
              {appointment.profileName ? (
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {appointment.profileName}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => downloadAppointmentsCalendar([appointment], appointment.title)} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]">
              Add to calendar (.ics)
            </button>
            <Link
              href={appointmentRoutes.edit(appointment.id)}
              className="rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Edit appointment
            </Link>
            <Link
              href={appointmentRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to appointments
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Doctor</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{appointment.doctorName ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Specialty</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{appointment.specialty ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Location</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{appointment.location ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Reminder</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{appointment.reminderSent ? 'Queued' : 'Pending'}</p>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Visit notes</p>
          <div className="mt-4 rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
            <p className="text-sm leading-7 text-[#5c6d5f]">{appointment.notes?.trim() || 'No appointment notes recorded yet.'}</p>
          </div>
        </article>

        <div className="space-y-6">
          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Care summary</p>
            <div className="mt-4 grid gap-4">
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">When</p>
                <p className="mt-2 text-sm font-medium text-[#1a2e22]">{formatAppointmentWhen(appointment.appointmentDate)}</p>
              </div>
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Overview</p>
                <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">{formatAppointmentMeta(appointment)}</p>
              </div>
              <div className="rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Last updated</p>
                <p className="mt-2 text-sm font-medium text-[#1a2e22]">{formatDisplayDate(appointment.updatedAt)}</p>
              </div>
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#c45c4a]/20 bg-[#fdf4f2] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9b4336]">Danger zone</p>
            <p className="mt-3 text-sm leading-7 text-[#7a3d32]">
              Delete only if this appointment should be removed from the care record.
            </p>
            <button
              type="button"
              onClick={handleDeleteAppointment}
              disabled={deleteState.isLoading}
              className="mt-4 rounded-full border border-[#c45c4a]/30 bg-white px-4 py-2 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fff7f5] disabled:opacity-60"
            >
              {deleteState.isLoading ? 'Deleting...' : 'Delete appointment'}
            </button>
          </article>
        </div>
      </section>
    </div>
  );
}
