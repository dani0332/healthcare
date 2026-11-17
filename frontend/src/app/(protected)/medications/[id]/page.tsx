'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { MedicationDetailView } from '@/components/medications/medication-detail-view';
import { medicationRoutes } from '@/lib/routes';
import { useGetMedicationQuery } from '@/store/api/medicationsApi';

export default function MedicationDetailPage() {
  const params = useParams<{ id: string }>();
  const medicationId = params?.id?.trim() ?? '';
  const { data: medication, isLoading, isError } = useGetMedicationQuery(medicationId, {
    skip: !medicationId,
  });

  if (!medicationId) {
    return (
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 shadow-[0_12px_28px_rgba(26,46,34,0.04)]">
        <p className="text-sm text-[#5c6d5f]">We could not find that medication.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 shadow-[0_12px_28px_rgba(26,46,34,0.04)]">
        <p className="text-sm text-[#5c6d5f]">Loading medication...</p>
      </section>
    );
  }

  if (isError || !medication) {
    return (
      <section className="rounded-2xl border border-[#F0C8C1] bg-[#FFF8F6] p-6 shadow-[0_12px_28px_rgba(26,46,34,0.04)]">
        <p className="text-sm text-[#9b4336]">We could not load that medication.</p>
        <Link
          href={medicationRoutes.list}
          className="mt-4 inline-flex rounded-lg bg-[#16803B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D6D2D]"
        >
          Back to medications
        </Link>
      </section>
    );
  }

  return <MedicationDetailView medication={medication} />;
}
