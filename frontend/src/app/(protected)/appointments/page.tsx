'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { AppointmentsCalendar } from '@/components/appointments/appointments-calendar';
import { CalendarSubscribePanel } from '@/components/appointments/calendar-subscribe-panel';
import { AppointmentsOverview } from '@/components/appointments/appointments-overview';
import { appointmentRoutes } from '@/lib/routes';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';

export default function AppointmentsPage() {
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const queryProfileId = searchParams.get('profileId');

  const { data: profiles, isLoading: profilesLoading, isError: profilesError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const profileId = useMemo(() => {
    if (!profiles?.length) return null;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) return queryProfileId;
    if (activeProfileId && profiles.some((profile) => profile.id === activeProfileId)) return activeProfileId;
    return profiles[0]?.id ?? null;
  }, [activeProfileId, profiles, queryProfileId]);

  useEffect(() => {
    if (profileId) {
      dispatch(setActiveProfileId(profileId));
    }
  }, [dispatch, profileId]);

  const {
    data: appointments,
    isLoading: appointmentsLoading,
    isFetching: appointmentsFetching,
    isError: appointmentsError,
  } = useGetAppointmentsQuery(profileId ? { profileId } : undefined, { skip: !profileId });

  const activeProfile = profiles?.find((profile) => profile.id === profileId);
  const { can } = useProfilePermissions(activeProfile?.id);
  const canAddAppointment = can('appointments.add');
  const canEditAppointment = can('appointments.edit');
  const allAppointments = useMemo(
    () =>
      [...(appointments ?? [])].sort(
        (left, right) => new Date(left.appointmentDate).getTime() - new Date(right.appointmentDate).getTime(),
      ),
    [appointments],
  );

  return (
    <main className="w-full pb-12">
      {profileId ? (
        <div className="mb-6">
          <CalendarSubscribePanel appointments={allAppointments} />
        </div>
      ) : null}

      <AppointmentsOverview
        createHref={profileId ? `${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}` : undefined}
        canAdd={canAddAppointment}
        canEdit={canEditAppointment}
        appointments={appointments}
        isLoading={appointmentsLoading || appointmentsFetching}
        isError={appointmentsError}
      />

      <section className="mt-12 w-full pb-12">
        <h1 className="mt-2 page-title">Calendar</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
          See upcoming visits in one shared calendar so everyone in the care circle can plan ahead.
        </p>

        {profilesError ? (
          <p className="mt-6 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
            We could not load the active care profile. Please refresh and try again.
          </p>
        ) : null}
        {profilesLoading ? <p className="mt-6 rounded-xl bg-white px-4 py-3 text-sm text-[#5C6D5F]">Loading calendar...</p> : null}

        {profileId ? (
          <section className="mt-8">
            <AppointmentsCalendar
              appointments={allAppointments}
              profileId={profileId}
              canAdd={false}
              isLoading={appointmentsLoading || appointmentsFetching}
              isError={appointmentsError}
            />
          </section>
        ) : !profilesLoading && !profilesError ? (
          <p className="mt-8 text-sm text-[#5C6D5F]">Preparing your care profile...</p>
        ) : null}
      </section>
    </main>
  );
}
