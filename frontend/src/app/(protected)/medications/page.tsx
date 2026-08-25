'use client';

import Link from 'next/link';
import { MedicationsTable } from '@/components/medications/medications-table';
import { MedicationInteractionChecker } from '@/components/medications/medication-interaction-checker';
import { LockedMedicationsOverview } from '@/components/medications/locked-medications-overview';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

function UploadIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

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

  const activeMedications = medications?.filter((item) => item.isActive) ?? [];
  const inactiveMedications = medications?.filter((item) => !item.isActive) ?? [];
  const zipCode = profile?.zipCode ?? null;
  const canEdit = profile?.canEdit ?? true;
  const createHref = profileId ? `${medicationRoutes.create}?profileId=${encodeURIComponent(profileId)}` : medicationRoutes.create;
  const importHref = profileId ? `${medicationRoutes.import}?profileId=${encodeURIComponent(profileId)}` : medicationRoutes.import;

  return (
    <main className="mx-auto w-full pb-10">
      {!profilesLoading && profileId && !isLoading && !isFetching && !isError ? (
        <LockedMedicationsOverview medications={medications ?? []} profileId={profileId} canEdit={canEdit} />
      ) : null}

      <section className="border-t border-[#E8E0D8] pt-12">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#315C42] transition-colors hover:text-[#1A2E22]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Back to dashboard
      </Link>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
          <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">Your Medications</h1>
        </div>
        {canEdit ? <div className="flex flex-wrap gap-2">
          <Link href={importHref} className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#3B6B4E] bg-white px-4 py-2.5 text-sm font-semibold text-[#315C42] shadow-sm transition-all duration-200 hover:bg-[#EBF4EE]"><UploadIcon />Import medications</Link>
          <Link href={createHref} className="inline-flex items-center justify-center rounded-2xl bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#315C42]">Add medication</Link>
        </div> : <span className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F]">View-only access</span>}
      </div>

      {!profilesLoading && !profileId ? (
        <section className="mt-16 rounded-2xl border border-[#E8E0D8] bg-white p-10 text-center shadow-sm">
          <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">Create a care profile first</h2>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-xl bg-[#3B6B4E] px-5 py-3 text-sm font-semibold text-white">Create care profile</Link>
        </section>
      ) : isLoading || isFetching ? (
        <section className="mt-16 rounded-2xl border border-[#E8E0D8] bg-white p-10 text-center text-sm text-[#5C6D5F]">Loading medications...</section>
      ) : isError ? (
        <section className="mt-16 rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336]">We could not load medications right now.</section>
      ) : !medications?.length ? (
        <section className="mt-10 rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center shadow-sm">
          <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF4EE] text-[#3B6B4E]">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden><rect x="6" y="8" width="12" height="8" rx="2" /><path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" /><path d="M12 11v3M10.5 12.5h3" strokeLinecap="round" /></svg>
          </span>
          <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">No medications tracked yet</h2>
          <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-[#5C6D5F]">{canEdit ? 'Adding medications takes 30 seconds - and you\'ll never miss a dose again.' : 'This profile has not shared any medications yet. Your current role is view-only.'}</p>
          {canEdit ? <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href={createHref} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#315C42]"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>Add first medication</Link>
            <Link href={importHref} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#3B6B4E] bg-white px-5 py-2.5 text-sm font-semibold text-[#315C42] shadow-sm transition-all duration-200 hover:bg-[#EBF4EE]"><UploadIcon />Import from CSV</Link>
          </div> : null}
        </section>
      ) : (
        <div className="mt-8 space-y-4">
          <MedicationsTable medications={medications} profileId={profileId} zipCode={zipCode} canEdit={canEdit} />
          {activeMedications.length >= 2 ? <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5"><MedicationInteractionChecker medications={activeMedications} /></section> : null}
        </div>
      )}
      </section>
    </main>
  );
}
