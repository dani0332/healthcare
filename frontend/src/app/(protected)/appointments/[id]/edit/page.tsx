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
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">We could not find that appointment.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">Loading appointment...</p>
      </section>
    );
  }

  if (isError || !appointment) {
    return (
      <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#9b4336]">We could not load that appointment.</p>
        <Link
          href={appointmentRoutes.list}
          className="mt-4 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Back to appointments
        </Link>
      </section>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Edit appointment
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Update the visit details, doctor information, and preparation notes without leaving the secure workspace.
        </p>

        <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
          <AppointmentForm
            mode="edit"
            profileId={appointment.profileId}
            profileName={appointment.profileName}
            appointment={appointment}
          />
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={appointmentRoutes.detail(appointment.id)} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to appointment
          </Link>
        </p>
      </div>
    </div>
  );
}
