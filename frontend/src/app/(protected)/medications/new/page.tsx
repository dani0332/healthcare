'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MedicationForm } from '@/components/medications/medication-form';
import { SkeletonAnnounce, SkeletonForm } from '@/components/shared/skeleton';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewMedicationPage() {
  const searchParams = useSearchParams();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles, isLoading } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });

  const requestedProfileId = searchParams.get('profileId');
  const profileId =
    requestedProfileId && profiles?.some((item) => item.id === requestedProfileId)
      ? requestedProfileId
      : (activeProfileId ?? profiles?.[0]?.id ?? null);
  const profile = profiles?.find((item) => item.id === profileId);
  const profileName = profile?.fullName ?? null;
  // This page only adds, so the permission it needs is the add one. A role allowed to
  // amend existing medications but not create new ones lands on the notice below.
  const canEdit = useProfilePermissions(profile?.id).can('medications.add');

  return (
    <main className="mx-auto w-full max-w-4xl pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header>
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">
          Add Medication
        </h1>
        <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
          Track dosing, refills, and who prescribed it so everyone on the care team stays aligned
        </p>
      </header>

      <div className="mt-7">
        {profileId && !canEdit ? (
          <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 text-sm text-[#5C6D5F] sm:px-6 sm:py-6">
            <p className="text-lg font-bold text-[#1A2E22]">View-only access</p>
            <p className="mt-2 leading-6">
              Your care circle role can view this profile, but cannot add medications. Ask the profile owner for editor
              access.
            </p>
            <Link
              href={medicationRoutes.list}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
            >
              Back to medications
            </Link>
          </div>
        ) : profileId ? (
          /* No wrapper card: the form brings its own sections. */
          <MedicationForm mode="create" profileId={profileId} profileName={profileName} />
        ) : isLoading ? (
          <>
            <SkeletonAnnounce label="Loading the active profile" />
            <SkeletonForm fields={8} />
          </>
        ) : (
          <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 text-sm text-[#5C6D5F] sm:px-6 sm:py-6">
            <p className="text-lg font-bold text-[#1A2E22]">No care profile yet</p>
            <p className="mt-2 leading-6">Create a care profile first, then come back to add a medication.</p>
            <Link
              href={profileRoutes.create}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
            >
              Create care profile
            </Link>
          </div>
        )}
      </div>

      <p className="mt-8 text-center text-sm">
        <Link href="/dashboard" className="font-medium text-[#1A2E22] hover:text-[#0B8738] hover:underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
