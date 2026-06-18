'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppointmentForm } from '@/components/appointments/appointment-form';
import { appointmentRoutes, profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewAppointmentPage() {
  const searchParams = useSearchParams();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const queryProfileId = searchParams.get('profileId');
  const { data: profiles, isLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const queryProfile = profiles?.find((profile) => profile.id === queryProfileId);
  const activeStoreProfile = profiles?.find((profile) => profile.id === activeProfileId);
  const resolvedProfileId = queryProfile?.id ?? activeStoreProfile?.id ?? profiles?.[0]?.id ?? null;
  const resolvedProfileName = queryProfile?.fullName ?? activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  if (!isLoading && !resolvedProfileId) {
    return (
      <div className="w-full">
        <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            New appointment
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Create a care profile first so appointments can be attached to the correct person.
          </p>
          <p className="mt-6 text-center text-sm text-[#5c6d5f]">
            <Link href={profileRoutes.create} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
              Create care profile
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          New appointment
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Add the next visit for the active care profile and keep doctor details, timing, and preparation notes in the same secure record.
        </p>

        {resolvedProfileId ? (
          <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
            <AppointmentForm mode="create" profileId={resolvedProfileId} profileName={resolvedProfileName} />
          </div>
        ) : (
          <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5 text-sm text-[#5c6d5f]">
            Loading the active profile...
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={appointmentRoutes.list} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to appointments
          </Link>
        </p>
      </div>
    </div>
  );
}
