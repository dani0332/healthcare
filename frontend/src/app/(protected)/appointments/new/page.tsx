'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewAppointmentPage() {
  const searchParams = useSearchParams();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles, isLoading, isError } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });
  const requestedId = searchParams.get('profileId');
  const profileId = requestedId && profiles?.some((profile) => profile.id === requestedId) ? requestedId : activeProfileId ?? profiles?.[0]?.id ?? null;
  const profile = profiles?.find((item) => item.id === profileId);
  const profileName = profile?.fullName ?? null;
  const canEdit = profile?.canEdit ?? true;

  return (
    <main className="mx-auto w-full max-w-xl pb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1A2E22]">Add appointment</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">Track important medical visits so your care circle can stay aligned and prepared.</p>
      <section className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
        <div className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]" />
        {profileId && !canEdit ? (
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 text-sm text-[#5C6D5F]">
            <p className="font-semibold text-[#1A2E22]">View-only access</p>
            <p className="mt-2">Your care circle role can view this profile, but cannot add appointments. Ask the profile owner for editor access.</p>
            <Link href="/appointments" className="mt-4 inline-flex rounded-xl bg-[#7BAE8A] px-4 py-2 font-semibold text-white">Back to appointments</Link>
          </div>
        ) : profileId ? <AppointmentForm mode="create" profileId={profileId} profileName={profileName} /> : isLoading ? <p className="text-sm text-[#5C6D5F]">Loading the active profile...</p> : isError ? <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] p-4 text-sm text-[#7a3d32]">We could not load the active care profile. Please return to appointments and try again.</p> : <p className="text-sm text-[#5C6D5F]">Preparing your care profile...</p>}
      </section>
      <p className="mt-8 text-center"><Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">Back to dashboard</Link></p>
    </main>
  );
}
