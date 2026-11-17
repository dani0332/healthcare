'use client';

import { LockedMedicationsOverview } from '@/components/medications/locked-medications-overview';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { MedicationDoseHistoryTable } from '@/components/medications/medication-dose-history-table';
import { MedicationInteractionChecker } from '@/components/medications/medication-interaction-checker';
import { MedicationRefillReminders } from '@/components/medications/medication-refill-reminders';
import {
  SkeletonAnnounce,
  SkeletonList,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

export default function MedicationsPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles, isLoading: profilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });
  const profileId = activeProfileId ?? profiles?.[0]?.id;
  const profile = profiles?.find((item) => item.id === profileId);
  const {
    data: medications,
    isLoading,
    isFetching,
    isError,
  } = useGetMedicationsQuery(profileId ? { profileId } : undefined, {
    skip: !authInitialized || !isAuthenticated || !profileId,
  });

  const { can } = useProfilePermissions(profile?.id);
  const canAdd = can('medications.add');
  const canEdit = can('medications.edit');
  const canDelete = can('medications.delete');
  // Inactive medications are not being taken, so pairing them with the rest would report
  // interactions nobody is exposed to.
  const activeMedications = (medications ?? []).filter((medication) => medication.isActive);
  const ready = !profilesLoading && profileId && !isLoading && !isFetching && !isError;

  return (
    <main className="mx-auto w-full pb-10">
      {ready ? (
        <>
          <LockedMedicationsOverview
            medications={medications ?? []}
            profileId={profileId}
            zipCode={profile?.zipCode?.trim() || null}
            canAdd={canAdd}
            canEdit={canEdit}
            canDelete={canDelete}
          />
          {/* Above the interaction check: a prescription about to run out is the more
              immediate thing, and both were previously only visible by scanning a table
              column or opening a medication. */}
          <MedicationRefillReminders medications={medications ?? []} />
          {/* Between the active list and the dose history, where a caregiver reviewing the
              whole regimen will pass it. It used to be reachable only by opening a single
              medication, which is the one place a pairwise check is least useful. No
              `onlyForMedicationId`, so it reports every interaction in the regimen. */}
          <div className="mt-8">
            <MedicationInteractionChecker medications={activeMedications} />
          </div>
          <MedicationDoseHistoryTable profileId={profileId} canEdit={canEdit} />
        </>
      ) : isError ? (
        <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
          We could not load medications right now. Refresh the page or try again shortly.
        </p>
      ) : (
        /* The page used to render nothing at all until everything had resolved, so it read
           as broken rather than as loading. */
        <div className="space-y-6">
          <SkeletonAnnounce label="Loading medications" />
          <SkeletonPageHeader />
          <SkeletonStatTiles count={4} />
          <SkeletonList count={5} withAvatar={false} />
        </div>
      )}
    </main>
  );
}
