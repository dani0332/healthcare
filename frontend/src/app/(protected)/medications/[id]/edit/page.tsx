'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { MedicationForm } from '@/components/medications/medication-form';
import { SkeletonAnnounce, SkeletonForm } from '@/components/shared/skeleton';
import { medicationRoutes } from '@/lib/routes';
import { useGetMedicationQuery } from '@/store/api/medicationsApi';

function MedicationLoadError({ message }: { message: string }) {
  return (
    <section className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-6">
      <p className="text-sm text-[#A9293D]">{message}</p>
      <Link
        href={medicationRoutes.list}
        className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
      >
        Back to medications
      </Link>
    </section>
  );
}

export default function EditMedicationPage() {
  const params = useParams<{ id: string }>();
  const medicationId = params?.id?.trim() ?? '';
  const { data: medication, isLoading, isError } = useGetMedicationQuery(medicationId, { skip: !medicationId });

  if (!medicationId) return <MedicationLoadError message="We could not find that medication." />;

  return (
    <main className="mx-auto w-full max-w-4xl pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header>
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">
          Edit medication
        </h1>
        <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
          Update the details, refill planning, and caregiver notes in one place
        </p>
      </header>

      <div className="mt-7">
        {isLoading ? (
          <>
            <SkeletonAnnounce label="Loading medication" />
            <SkeletonForm fields={8} />
          </>
        ) : isError || !medication ? (
          <MedicationLoadError message="We could not load that medication." />
        ) : (
          /* The form supplies its own section cards, so there is no wrapper here — the
             previous nesting put a card inside a card inside a card. */
          <MedicationForm
            mode="edit"
            profileId={medication.profileId}
            profileName={medication.profileName}
            medication={medication}
          />
        )}
      </div>

      {medication ? (
        <p className="mt-8 text-center text-sm text-[#5C6D5F]">
          <Link
            href={medicationRoutes.detail(medication.id)}
            className="font-medium text-[#315C42] underline-offset-2 hover:underline"
          >
            Back to medication
          </Link>
        </p>
      ) : null}
    </main>
  );
}
