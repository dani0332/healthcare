'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AppointmentDetailView } from '@/components/appointments/appointment-detail-view';
import { appointmentRoutes } from '@/lib/routes';
import { useGetAppointmentQuery } from '@/store/api/appointmentsApi';

export default function AppointmentDetailPage() {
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
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
        >
          Back to appointments
        </Link>
      </section>
    );
  }

  return <AppointmentDetailView appointment={appointment} />;
}
