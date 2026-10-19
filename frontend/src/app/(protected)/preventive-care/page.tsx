'use client';

import Link from 'next/link';
import { PreventiveCareTab } from '@/components/preventive-care/preventive-care-tab';
import { profileRoutes } from '@/lib/routes';
import { useGetPreventiveCareQuery } from '@/store/api/preventiveCareApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function PreventiveCarePage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: preventiveCare, isLoading, isFetching, isError } = useGetPreventiveCareQuery(resolvedProfileId ?? '', {
    skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
  });

  if (!isProfilesLoading && (profiles?.length ?? 0) === 0) {
    return (
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 shadow-[0_12px_28px_rgba(26,46,34,0.05)]">
        <div className="rounded-xl border border-dashed border-[#B8DDBF] bg-[#F7FBF8] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#16803B]">Profiles required</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#1A2E22]">Create a care profile first</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#789087]">
            Preventive care tracking is attached to care profiles, not directly to the account. Create a profile first, then return here to manage screenings.
          </p>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-lg bg-[#16803B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F6B31]">
            Create care profile
          </Link>
        </div>
      </section>
    );
  }

  return (
    <main className="space-y-6 pb-12">
      <header className="px-1">
        <p className="text-sm font-medium text-[#789087]">Health planning</p>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-[-0.03em] text-[#1A2E22] sm:text-5xl">
          Preventive Care{activeProfileName ? ` for ${activeProfileName}` : ''}
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-[#789087]">
          Track preventive screenings, vaccinations, and routine care to support long-term health.
        </p>
      </header>

      {isLoading || isFetching ? (
        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 text-sm text-[#789087] shadow-[0_12px_28px_rgba(26,46,34,0.05)]">
          Loading preventive care schedule...
        </section>
      ) : isError ? (
        <section className="rounded-2xl border border-[#F0C8C1] bg-[#FFF8F6] p-6 text-sm text-[#C45C4A] shadow-[0_12px_28px_rgba(26,46,34,0.05)]">
          We could not load preventive care right now.
        </section>
      ) : resolvedProfileId ? (
        <PreventiveCareTab profileId={resolvedProfileId} initialData={preventiveCare ?? []} />
      ) : null}
    </main>
  );
}
