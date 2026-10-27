'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { circleRoutes, profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import { RolesPermissionsPanel } from './roles-permissions-panel';

export function RolesPageClient() {
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading } = useGetProfilesQuery();
  const queryProfileId = searchParams.get('profileId');

  useEffect(() => {
    if (!profiles.length) return;

    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId) && queryProfileId !== activeProfileId) {
      dispatch(setActiveProfileId(queryProfileId));
      return;
    }

    if (!activeProfileId && profiles[0]) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () =>
      profiles.find((profile) => profile.id === activeProfileId) ??
      profiles.find((profile) => profile.id === queryProfileId) ??
      profiles[0] ??
      null,
    [activeProfileId, profiles, queryProfileId],
  );

  if (isLoading) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6 text-sm text-[#5C6D5F]">
        Loading profiles...
      </section>
    );
  }

  if (!activeProfile) {
    return (
      <section className="rounded-[14px] border border-[#E1EAE5] bg-white p-6">
        <h2 className="text-[22px] font-bold leading-tight text-[#1A2E22]">No profile selected yet</h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
          Create a care profile first. Roles belong to one profile, so there is nothing to set up until there is a
          profile to set it up for.
        </p>
        <Link
          href={profileRoutes.create}
          className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <Link href={circleRoutes.list} className="text-sm font-semibold text-[#0B8738] transition hover:text-[#08732F]">
          &larr; Back to care circle
        </Link>
        <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-[#20362C] sm:text-[36px]">
          Roles &amp; permissions
        </h1>
        <p className="max-w-3xl text-sm leading-7 text-[#5c6d5f]">
          Decide exactly what each role can see and change on this care profile. The same person can hold a different
          role on each of your profiles.
        </p>
      </header>

      <RolesPermissionsPanel profileId={activeProfile.id} profileName={activeProfile.fullName?.trim() || 'this profile'} />
    </main>
  );
}
