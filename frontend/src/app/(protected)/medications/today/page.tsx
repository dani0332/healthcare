'use client';

import Link from 'next/link';
import { MedicationDoseTracker } from '@/components/medications/medication-dose-tracker';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function MedicationsTodayPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const { data: profiles } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: medications = [], isLoading, isError } = useGetMedicationsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, isActive: true } : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  if (!resolvedProfileId || !activeProfileName) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">Select or create a care profile before viewing today&apos;s medications.</p>
        <div className="mt-4 flex gap-3">
          <Link href={profileRoutes.create} className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white">
            Create care profile
          </Link>
          <Link href={medicationRoutes.list} className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f]">
            Back to medications
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Today</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">Today&apos;s medications</h1>
            <p className="mt-2 text-sm text-[#5c6d5f]">For {activeProfileName}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={medicationRoutes.list} className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f]">
              Back to medications
            </Link>
          </div>
        </div>
      </section>

      {isLoading ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading today&apos;s medications...
        </section>
      ) : isError ? (
        <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          We could not load today&apos;s medications right now.
        </section>
      ) : medications.length > 0 ? (
        <section className="space-y-4">
          {medications.map((medication) => (
            <MedicationDoseTracker
              key={medication.id}
              medicationId={medication.id}
              medicationName={medication.name}
              frequency={medication.frequency}
            />
          ))}
        </section>
      ) : (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-sm text-[#5c6d5f]">No active medications are available for this profile yet.</p>
        </section>
      )}
    </div>
  );
}
