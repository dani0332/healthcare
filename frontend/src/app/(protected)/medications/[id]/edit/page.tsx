'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { MedicationForm } from '@/components/medications/medication-form';
import { medicationRoutes } from '@/lib/routes';
import { useGetMedicationQuery } from '@/store/api/medicationsApi';

export default function EditMedicationPage() {
  const params = useParams<{ id: string }>();
  const medicationId = params?.id?.trim() ?? '';
  const { data: medication, isLoading, isError } = useGetMedicationQuery(medicationId, {
    skip: !medicationId,
  });

  if (!medicationId) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">We could not find that medication.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">Loading medication...</p>
      </section>
    );
  }

  if (isError || !medication) {
    return (
      <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#9b4336]">We could not load that medication.</p>
        <Link
          href={medicationRoutes.list}
          className="mt-4 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Back to medications
        </Link>
      </section>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Edit medication
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Update the medication details, refill planning, and caregiver notes without leaving the secure workspace.
        </p>

        <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
          <MedicationForm
            mode="edit"
            profileId={medication.profileId}
            profileName={medication.profileName}
            medication={medication}
          />
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={medicationRoutes.detail(medication.id)} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to medication
          </Link>
        </p>
      </div>
    </div>
  );
}
