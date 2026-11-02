'use client';

import Link from 'next/link';
import { formatAppointmentMeta, formatAppointmentWhen, getAppointmentTimingClasses, getAppointmentTimingLabel } from '@/lib/appointments';
import { appointmentRoutes } from '@/lib/routes';
import type { Appointment } from '@/types/appointments';

type Props = {
  appointment: Appointment;
};

export function AppointmentCard({ appointment }: Props) {
  return (
    <article className="rounded-[1.5rem] border border-[#DDE7E1] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)] transition hover:-translate-y-px">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">{appointment.title}</p>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getAppointmentTimingClasses(appointment.appointmentDate)}`}>
              {getAppointmentTimingLabel(appointment.appointmentDate)}
            </span>
          </div>
          <p className="mt-2 text-sm font-medium text-[#315C42]">{formatAppointmentWhen(appointment.appointmentDate)}</p>
          <p className="mt-2 text-sm text-[#5c6d5f]">{formatAppointmentMeta(appointment)}</p>
        </div>

        <div className="rounded-[1.2rem] bg-[#FBFDFC] px-3 py-2 text-right">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#789087]">Reminder</p>
          <p className="mt-1 text-sm font-semibold text-[#1a2e22]">{appointment.reminderSent ? 'Queued' : 'Pending'}</p>
        </div>
      </div>

      {appointment.notes ? (
        <div className="mt-4 rounded-[1.2rem] border border-[#DDE7E1] bg-[#FBFDFC] p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#789087]">Notes</p>
          <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">{appointment.notes}</p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={appointmentRoutes.detail(appointment.id)}
          className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
        >
          Open appointment
        </Link>
        <Link
          href={appointmentRoutes.edit(appointment.id)}
          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]"
        >
          Edit
        </Link>
      </div>
    </article>
  );
}
