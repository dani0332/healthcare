'use client';

import { useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { circleRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import { InviteForm } from './invite-form';

function StepIcon({ children }: { children: React.ReactNode }) {
  return <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F9F5] text-[#0B8738]">{children}</span>;
}

function AccessIcon({ src, alt }: { src: string; alt: string }) {
  return <img src={src} alt={alt} className="h-9 w-9 shrink-0 object-contain" />;
}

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
    <main className="mx-auto w-full min-w-0 max-w-[1140px] pb-8 sm:pb-12">
      <header className="mb-5 sm:mb-6">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#1A2E22] sm:text-[32px]">Invite Caregiver</h1>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_362px]">
        <section className="min-w-0">
          <InviteForm
            profileId={activeProfile.id}
            variant="locked"
            onSuccess={() => router.push(circleRoutes.list)}
          />
        </section>

        <aside className="space-y-6">
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[#1A2E22]">How Invitation Works</h2>
            <div className="mt-5">
              <div className="flex gap-4">
                <StepIcon><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><path d="m4 6 8 6 8-6"/></svg></StepIcon>
                <div className="min-w-0"><p className="text-sm font-semibold text-[#1A2E22]">1. Send Invitation</p><p className="mt-1.5 text-xs leading-5 text-[#789087]">We&apos;ll send an invitation email to the caregiver.</p></div>
              </div>
              <div className="ml-5 h-5 border-l border-dashed border-[#B6CFC0]" aria-hidden />
              <div className="flex gap-4">
                <StepIcon><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3 2.2-4.5 5.5-4.5s5 1.5 5.5 4.5M17 8v6M14 11h6" strokeLinecap="round"/></svg></StepIcon>
                <div className="min-w-0"><p className="text-sm font-semibold text-[#1A2E22]">2. Caregiver Accepts</p><p className="mt-1.5 text-xs leading-5 text-[#789087]">The caregiver accepts the invitation and creates an account.</p></div>
              </div>
              <div className="ml-5 h-5 border-l border-dashed border-[#B6CFC0]" aria-hidden />
              <div className="flex gap-4">
                <StepIcon><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m12 3 7 3v5c0 4.5-3 7.8-7 10-4-2.2-7-5.5-7-10V6z"/><path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round"/></svg></StepIcon>
                <div className="min-w-0"><p className="text-sm font-semibold text-[#1A2E22]">3. Access Granted</p><p className="mt-1.5 text-xs leading-5 text-[#789087]">Once accepted, they can access according to the permissions you set.</p></div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[#1A2E22]">What They Can See</h2>
            <div className="mt-4 divide-y divide-[#E7ECE9]">
              {[
                ['Health Information', 'Vitals, conditions, health history', 'cardiology.svg'],
                ['Medications', 'Current medications and schedules', 'Medications_v2.svg'],
                ['Appointments', 'Upcoming and past appointments', 'Appointments_v2.svg'],
                ['Care Tasks', 'Daily tasks and care plans', 'CareTasks_v2.svg'],
                ['Messages', 'Communicate with care team', 'Messages.svg'],
                ['Documents', 'Medical reports and documents', 'Documents_v2.svg'],
              ].map(([title, description, icon]) => (
                <div key={title} className="flex min-w-0 items-center gap-3 py-2.5">
                  <AccessIcon src={`/images/dashboard/${icon}`} alt="" />
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium text-[#1A2E22]">{title}</p><p className="mt-0.5 text-[11px] text-[#789087]">{description}</p></div>
                  <span className="text-sm font-semibold text-[#0B8738]">✓</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <StepIcon><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></StepIcon>
              <div><h2 className="text-sm font-semibold text-[#1A2E22]">Privacy &amp; Security</h2><p className="mt-2 text-xs leading-5 text-[#789087]">All invitations and data sharing are secure and HIPAA compliant. You can change access or revoke permissions anytime.</p></div>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
