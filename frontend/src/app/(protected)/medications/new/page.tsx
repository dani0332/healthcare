'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MedicationForm } from '@/components/medications/medication-form';
import { profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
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
  const profileId = requestedProfileId && profiles?.some((item) => item.id === requestedProfileId) ? requestedProfileId : activeProfileId ?? profiles?.[0]?.id ?? null;
  const profile = profiles?.find((item) => item.id === profileId);
  const profileName = profile?.fullName ?? null;
  const canEdit = profile?.canEdit ?? true;

  return (
    <main className="mx-auto w-full max-w-[660px] pb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
      <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium text-[#1A2E22]">Add medication</h1>
      <p className="mt-3 text-sm leading-6 text-[#5C6D5F]">Track dosing, refills, and who prescribed it so everyone on the care team stays aligned.</p>

      <section className="mt-10 rounded-2xl border border-[#7BAE8A]/25 bg-gradient-to-br from-white to-[#7BAE8A]/[0.06] p-8 shadow-sm">
        <div className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]" />
        {profileId && !canEdit ? (
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 text-sm text-[#5C6D5F]">
            <p className="font-semibold text-[#1A2E22]">View-only access</p>
            <p className="mt-2">Your care circle role can view this profile, but cannot add medications. Ask the profile owner for editor access.</p>
            <Link href="/medications" className="mt-4 inline-flex rounded-xl bg-[#7BAE8A] px-4 py-2 font-semibold text-white">Back to medications</Link>
          </div>
        ) : profileId ? <MedicationForm mode="create" profileId={profileId} profileName={profileName} /> : isLoading ? <p className="text-sm text-[#5C6D5F]">Loading the active profile...</p> : <div className="text-sm text-[#5C6D5F]"><p>Create a care profile first.</p><Link href={profileRoutes.create} className="mt-4 inline-flex rounded-xl bg-[#7BAE8A] px-4 py-2 text-white">Create care profile</Link></div>}
      </section>

      <p className="mt-8 text-center text-sm"><Link href="/dashboard" className="font-medium text-[#45785A] hover:underline">Back to dashboard</Link></p>
    </main>
  );
}
