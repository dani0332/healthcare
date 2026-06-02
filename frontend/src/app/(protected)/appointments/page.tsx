'use client';

import Link from 'next/link';
import { AppointmentCard } from '@/components/appointments/appointment-card';
import { appointmentRoutes, profileRoutes } from '@/lib/routes';
import { useGetAppointmentsQuery, useGetUpcomingAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function AppointmentsPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: appointments, isLoading, isFetching, isError } = useGetAppointmentsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: upcomingAppointments } = useGetUpcomingAppointmentsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          limit: 3,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const totalAppointments = appointments?.length ?? 0;
  const dueTodayCount =
    appointments?.filter((appointment) => {
      const date = new Date(appointment.appointmentDate);
      return date >= todayStart && date < tomorrowStart;
    }).length ?? 0;
  const nextWeekCount =
    appointments?.filter((appointment) => {
      const date = new Date(appointment.appointmentDate);
      return date >= now && date <= nextWeek;
    }).length ?? 0;
  const pastCount =
    appointments?.filter((appointment) => {
      const date = new Date(appointment.appointmentDate);
      return date < now;
    }).length ?? 0;

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Appointments
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              Keep medical visits, doctor details, and preparation notes in one protected workspace for the currently active care profile.
            </p>
            {activeProfileName ? <p className="mt-3 text-sm font-medium text-[#4A7A5C]">Active profile: {activeProfileName}</p> : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={appointmentRoutes.create}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              Add appointment
            </Link>
            <Link
              href={profileRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              View profiles
            </Link>
          </div>
        </div>
      </section>

      {!isProfilesLoading && (profiles?.length ?? 0) === 0 ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profiles required</p>
            <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
              Create a care profile first
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
              Appointments are attached to care profiles, not directly to the account. Create a profile first, then return here to track upcoming visits safely.
            </p>
            <Link
              href={profileRoutes.create}
              className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Create care profile
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Appointments</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{totalAppointments}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Today</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{dueTodayCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Next 7 days</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{nextWeekCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Past visits</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{pastCount}</p>
            </article>
          </section>

          {upcomingAppointments && upcomingAppointments.length > 0 ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Coming up next</p>
                  <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                    Upcoming visits
                  </h2>
                </div>
                <Link
                  href={appointmentRoutes.create}
                  className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
                >
                  Add another
                </Link>
              </div>
              <div className="mt-5 grid gap-4 xl:grid-cols-3">
                {upcomingAppointments.map((appointment) => (
                  <AppointmentCard key={appointment.id} appointment={appointment} />
                ))}
              </div>
            </section>
          ) : null}

          {isLoading || isFetching ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              Loading appointments...
            </section>
          ) : isError ? (
            <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              We could not load appointments right now.
            </section>
          ) : appointments && appointments.length > 0 ? (
            <section className="grid gap-4 xl:grid-cols-2">
              {appointments.map((appointment) => (
                <AppointmentCard key={appointment.id} appointment={appointment} />
              ))}
            </section>
          ) : (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">No appointments yet</p>
                <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                  Schedule the first visit
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                  Add the next appointment for this profile so doctor visits, reminders, and caregiver notes stay easy to review.
                </p>
                <Link
                  href={appointmentRoutes.create}
                  className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
                >
                  Add appointment
                </Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
