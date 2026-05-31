'use client';

import Link from 'next/link';
import { MedicationForm } from '@/components/medications/medication-form';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewMedicationPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const { data: profiles, isLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? null;
  const resolvedProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  if (!isLoading && !resolvedProfileId) {
    return (
      <div className="w-full">
        <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
          <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            New medication
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Create a care profile first so medications can be attached to the correct person.
          </p>
          <p className="mt-6 text-center text-sm text-[#5c6d5f]">
            <Link href={profileRoutes.create} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
              Create care profile
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          New medication
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Add a medication for the active care profile and keep refill planning, doctor details, and caregiver notes in the same secure record.
        </p>

        {resolvedProfileId ? (
          <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
            <MedicationForm mode="create" profileId={resolvedProfileId} profileName={resolvedProfileName} />
          </div>
        ) : (
          <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5 text-sm text-[#5c6d5f]">
            Loading the active profile...
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={medicationRoutes.list} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to medications
          </Link>
        </p>
      </div>
    </div>
  );
}
