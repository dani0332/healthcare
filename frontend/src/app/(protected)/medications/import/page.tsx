'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MedicationImportWizard } from '@/components/medications/medication-import-wizard';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function MedicationImportPage() {
  const searchParams = useSearchParams();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const { data: profiles } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const requestedProfileId = searchParams.get('profileId');
  const resolvedProfileId = requestedProfileId && profiles?.some((profile) => profile.id === requestedProfileId)
    ? requestedProfileId
    : activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: medications = [] } = useGetMedicationsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, isActive: true } : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  if (!resolvedProfileId || !activeProfileName) {
    return (
      <div className="space-y-6">
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-sm text-[#5c6d5f]">Select or create a care profile before importing medications.</p>
          <div className="mt-4 flex gap-3">
            <Link href={profileRoutes.create} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25">
              Create care profile
            </Link>
            <Link href={medicationRoutes.list} className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f]">
              Back to medications
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <MedicationImportWizard
      profileId={resolvedProfileId}
      profileName={activeProfileName}
      existingMedicationNames={medications.map((item) => item.name)}
    />
  );
}
