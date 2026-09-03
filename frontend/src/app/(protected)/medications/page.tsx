'use client';

import { LockedMedicationsOverview } from '@/components/medications/locked-medications-overview';
import { MedicationsTable } from '@/components/medications/medications-table';
import { MedicationDoseHistoryTable } from '@/components/medications/medication-dose-history-table';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

export default function MedicationsPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles, isLoading: profilesLoading } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });
  const profileId = activeProfileId ?? profiles?.[0]?.id;
  const profile = profiles?.find((item) => item.id === profileId);
  const { data: medications, isLoading, isFetching, isError } = useGetMedicationsQuery(
    profileId ? { profileId } : undefined,
    { skip: !authInitialized || !isAuthenticated || !profileId },
  );

  const canEdit = profile?.canEdit ?? true;

  return (
    <main className="mx-auto w-full pb-10">
      {!profilesLoading && profileId && !isLoading && !isFetching && !isError ? (
        <>
          <LockedMedicationsOverview medications={medications ?? []} profileId={profileId} canEdit={canEdit} />
          <MedicationDoseHistoryTable profileId={profileId} />
          <MedicationsTable
            medications={medications ?? []}
            profileId={profileId}
            zipCode={profile?.zipCode?.trim() || null}
            canEdit={canEdit}
          />
        </>
      ) : null}

    </main>
  );
}
