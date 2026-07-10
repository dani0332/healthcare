'use client';

import Link from 'next/link';
import { PreventiveCareTab } from '@/components/preventive-care/preventive-care-tab';
import { authRoutes, profileRoutes } from '@/lib/routes';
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
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Profiles required</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">Create a care profile first</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Preventive care tracking is attached to care profiles, not directly to the account. Create a profile first, then return here to manage screenings.
          </p>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]">
            Create care profile
          </Link>
        </div>
      </section>
    );
  }

  return (
    <main className="space-y-8">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <Link href={authRoutes.dashboard} className="text-sm font-medium text-[#315C42] hover:underline">
          ← Dashboard
        </Link>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Health planning</p>
          <h1 className="font-display text-3xl font-medium text-[#1A2E22]">Preventive Care{activeProfileName ? ` for ${activeProfileName}` : ''}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
            Keep recurring screenings visible so the care circle can stay ahead of overdue checkups, vaccines, and routine exams.
          </p>
        </header>
      </section>

      {isLoading || isFetching ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading preventive care schedule...
        </section>
      ) : isError ? (
        <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          We could not load preventive care right now.
        </section>
      ) : resolvedProfileId ? (
        <PreventiveCareTab profileId={resolvedProfileId} initialData={preventiveCare ?? []} />
      ) : null}
    </main>
  );
}
