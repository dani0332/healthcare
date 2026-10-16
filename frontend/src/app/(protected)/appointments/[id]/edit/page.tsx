'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { appointmentRoutes } from '@/lib/routes';
import { useGetAppointmentQuery } from '@/store/api/appointmentsApi';

export default function EditAppointmentPage() {
  const params = useParams<{ id: string }>();
  const appointmentId = params?.id?.trim() ?? '';
  const { data: appointment, isLoading, isError } = useGetAppointmentQuery(appointmentId, {
    skip: !appointmentId,
  });

  if (!appointmentId) {
    return (
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
        <p className="text-sm text-[#5c6d5f]">We could not find that appointment.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
        <p className="text-sm text-[#5c6d5f]">Loading appointment...</p>
      </section>
    );
  }

  if (isError || !appointment) {
    return (
      <section className="rounded-2xl border border-[#C45C4A]/25 bg-[#FFF8F6] p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
        <p className="text-sm text-[#9b4336]">We could not load that appointment.</p>
        <Link
          href={appointmentRoutes.list}
          className="mt-4 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          Back to appointments
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#108135]">Appointment management</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.035em] text-[#102A1E]">Edit appointment</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6C8175]">
            Update the visit details, doctor information, and preparation notes in one place.
          </p>
        </div>
        <Link
          href={appointmentRoutes.detail(appointment.id)}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#B8D9C2] bg-white px-4 py-2.5 text-sm font-semibold text-[#315C42] transition hover:border-[#108135] hover:bg-[#F1F8F3]"
        >
          Back to appointment
        </Link>
      </header>

      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-7 lg:p-8">
        <div className="mb-7 flex flex-col gap-2 border-b border-[#DCE8E0] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6C8175]">Visit details</p>
            <h2 className="mt-1 font-display text-xl font-medium text-[#1A2E22]">{appointment.title}</h2>
          </div>
          <p className="text-sm text-[#82958A]">{appointment.profileName ?? 'Selected care profile'}</p>
        </div>

        <AppointmentForm
          mode="edit"
          profileId={appointment.profileId}
          profileName={appointment.profileName}
          appointment={appointment}
        />
      </section>
    </main>
  );
}
