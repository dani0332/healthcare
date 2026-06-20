'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewAppointmentPage() {
  const searchParams = useSearchParams();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles, isLoading } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });
  const requestedId = searchParams.get('profileId');
  const profileId = requestedId && profiles?.some((profile) => profile.id === requestedId) ? requestedId : activeProfileId ?? profiles?.[0]?.id ?? null;
  const profileName = profiles?.find((profile) => profile.id === profileId)?.fullName ?? null;

  return (
    <main className="mx-auto w-full max-w-[740px] pb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Kincare</p>
      <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium text-[#1A2E22]">Add appointment</h1>
      <p className="mt-3 text-sm leading-6 text-[#5C6D5F]">Track important medical visits so your care circle can stay aligned and prepared.</p>
      <section className="mt-10 rounded-2xl border border-[#7BAE8A]/25 bg-gradient-to-br from-white to-[#7BAE8A]/[0.06] p-10 shadow-sm">
        <div className="mb-10 h-1 w-20 rounded-full bg-[#F2A97E]" />
        {profileId ? <AppointmentForm mode="create" profileId={profileId} profileName={profileName} /> : isLoading ? <p className="text-sm text-[#5C6D5F]">Loading the active profile...</p> : <div><p className="text-sm text-[#5C6D5F]">Create a care profile first.</p><Link href={profileRoutes.create} className="mt-4 inline-flex rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm text-white">Create care profile</Link></div>}
      </section>
      <p className="mt-8 text-center"><Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">Back to dashboard</Link></p>
    </main>
  );
}
