'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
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
  // This page only adds, so the permission it needs is the add one. A role allowed to
  // amend existing appointments but not create new ones lands on the notice below.
  const canEdit = useProfilePermissions(profile?.id).can('appointments.add');

  return (
    <main className="mx-auto w-full pb-12">
      <h1 className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#1A2E22]">Add Appointment</h1>
      <p className="mt-2 text-lg leading-7 text-[#789087]">Track important medical visits so everyone in the care team stays aligned and prepared</p>
      <section className="mt-6 rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-sm sm:p-8">
        {profileId && !canEdit ? (
          <div className="rounded-xl border border-[#DCE8E0] bg-[#F6FAF7] p-5 text-sm text-[#5C6D5F]">
            <p className="font-semibold text-[#1A2E22]">View-only access</p>
            <p className="mt-2">Your care circle role can view this profile, but cannot add appointments. Ask the profile owner for editor access.</p>
            <Link href="/appointments" className="mt-4 inline-flex rounded-lg bg-[#108135] px-4 py-2 font-semibold text-white">Back to appointments</Link>
          </div>
        ) : profileId ? <AppointmentForm mode="create" profileId={profileId} profileName={profileName} /> : isLoading ? <p className="text-sm text-[#5C6D5F]">Loading the active profile...</p> : isError ? <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] p-4 text-sm text-[#7a3d32]">We could not load the active care profile. Please return to appointments and try again.</p> : <p className="text-sm text-[#5C6D5F]">Preparing your care profile...</p>}
      </section>
      <p className="mt-8 text-center text-sm"><Link href="/dashboard" className="font-medium text-[#1A2E22] hover:text-[#0B8738] hover:underline">Back to dashboard</Link></p>
    </main>
  );
}
