'use client';

import { useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { circleRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import { InviteForm } from './invite-form';

export function InviteCaregiverPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading, isError } = useGetProfilesQuery();
  const queryProfileId = searchParams.get('profileId');

  useEffect(() => {
    if (!profiles.length) return;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) {
      if (queryProfileId !== activeProfileId) dispatch(setActiveProfileId(queryProfileId));
      return;
    }
    if (!activeProfileId || !profiles.some((profile) => profile.id === activeProfileId)) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === (queryProfileId ?? activeProfileId)) ?? profiles[0] ?? null,
    [activeProfileId, profiles, queryProfileId],
  );

  if (isLoading) {
    return <section className="mx-auto w-full max-w-[1140px] rounded-xl border border-[#DDE7E1] bg-white p-6 text-sm text-[#789087]">Loading invite form...</section>;
  }

  if (isError || !activeProfile) {
    return <section className="mx-auto w-full max-w-[1140px] rounded-xl border border-[#F0C8C1] bg-[#FDF4F2] p-6 text-sm text-[#7A3D32]">We could not load a care profile for this invitation.</section>;
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1140px] space-y-6 pb-8 sm:pb-12">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
        <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">Invite a Caregiver</h1>
        <p className="text-sm leading-7 text-[#5C6D5F]">
          Invite family members, doctors, or other caregivers to help manage and support this care profile.
        </p>
      </header>

      <section className="w-full min-w-0">
        <InviteForm
          profileId={activeProfile.id}
          variant="locked"
          showIntro={false}
          onSuccess={() => router.push(circleRoutes.list)}
        />
      </section>
    </main>
  );
}
