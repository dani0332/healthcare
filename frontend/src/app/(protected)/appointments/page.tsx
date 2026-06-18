'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { AppointmentsCalendar } from '@/components/appointments/appointments-calendar';
import { PreventiveCareTab } from '@/components/preventive-care/preventive-care-tab';
import { TodoCard } from '@/components/todos/todo-card';
import { appointmentRoutes, profileRoutes, todoRoutes } from '@/lib/routes';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetPreventiveCareQuery } from '@/store/api/preventiveCareApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';

type AppointmentTab = 'upcoming' | 'todos' | 'preventive';

function readTab(value: string | null): AppointmentTab {
  if (value === 'todos') return 'todos';
  if (value === 'preventive') return 'preventive';
  return 'upcoming';
}

function buildAppointmentsHref(profileId: string, tab: AppointmentTab) {
  return `${appointmentRoutes.list}?profileId=${encodeURIComponent(profileId)}&tab=${tab}`;
}

function firstName(value: string | null | undefined) {
  return value?.trim().split(/\s+/)[0] || 'Profile';
}

function EmptyAppointments({ profileId, profileName }: { profileId: string; profileName: string | null }) {
  return (
    <div className="rounded-xl border border-[#7BAE8A]/25 bg-white px-6 py-10 text-center shadow-sm">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
        <span className="text-2xl text-[#7BAE8A]">+</span>
      </div>
      <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium tracking-[-0.02em] text-[#1a2e22]">
        No upcoming appointments
      </h3>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">
        Track {firstName(profileName)}'s appointments so the whole circle stays in the loop.
      </p>
      <Link
        href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`}
        className="mt-6 inline-flex items-center justify-center rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a]"
      >
        Schedule first appointment
      </Link>
    </div>
  );
}

function EmptyTodos({ profileId }: { profileId: string }) {
  return (
    <section className="rounded-2xl border border-dashed border-[#E8E0D8] bg-white p-6 text-center shadow-sm">
      <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">No care tasks yet</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[#5C6D5F]">
        Add tasks for follow-ups, paperwork, transportation, or anything the care circle needs to handle.
      </p>
      <Link
        href={`${todoRoutes.create}?profileId=${encodeURIComponent(profileId)}`}
        className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
      >
        Add task
      </Link>
    </section>
  );
}

export default function AppointmentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const queryProfileId = searchParams.get('profileId');
  const activeTab = readTab(searchParams.get('tab'));
  const isOnboarding = searchParams.get('onboarding') === 'true';

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  useEffect(() => {
    if (!profiles?.length) return;

    const queryProfile = profiles.find((profile) => profile.id === queryProfileId);
    if (queryProfile) {
      dispatch(setActiveProfileId(queryProfile.id));
      return;
    }

    const selectedProfile = profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0];
    if (!queryProfileId || queryProfileId !== selectedProfile.id) {
      dispatch(setActiveProfileId(selectedProfile.id));
      router.replace(buildAppointmentsHref(selectedProfile.id, activeTab), { scroll: false });
    }
  }, [activeProfileId, activeTab, dispatch, profiles, queryProfileId, router]);

  const resolvedProfileId = useMemo(() => {
    if (!profiles?.length) return null;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) return queryProfileId;
    if (activeProfileId && profiles.some((profile) => profile.id === activeProfileId)) return activeProfileId;
    return profiles[0]?.id ?? null;
  }, [activeProfileId, profiles, queryProfileId]);

  const activeProfile = profiles?.find((profile) => profile.id === resolvedProfileId) ?? null;
  const activeProfileName = activeProfile?.fullName ?? null;

  const {
    data: appointments,
    isLoading: isAppointmentsLoading,
    isFetching: isAppointmentsFetching,
    isError: appointmentsError,
  } = useGetAppointmentsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
    { skip: !authInitialized || !isAuthenticated || !resolvedProfileId },
  );

  const {
    data: todos,
    isLoading: isTodosLoading,
    isError: todosError,
  } = useGetTodosQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
    { skip: !authInitialized || !isAuthenticated || !resolvedProfileId || activeTab !== 'todos' },
  );

  const {
    data: preventiveCare,
    isLoading: isPreventiveCareLoading,
    isError: preventiveCareError,
  } = useGetPreventiveCareQuery(resolvedProfileId ?? '', {
    skip: !authInitialized || !isAuthenticated || !resolvedProfileId || activeTab !== 'preventive',
  });

  const profileSelectHref = (profileId: string) => buildAppointmentsHref(profileId, activeTab);

  if (!isProfilesLoading && (profiles?.length ?? 0) === 0) {
    return (
      <div className="space-y-6">
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profiles required</p>
          <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Create a care profile first
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Appointments are attached to care profiles, not directly to the account. Create a profile first, then return here to track upcoming visits safely.
          </p>
          <Link
            href={profileRoutes.create}
            className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
          >
            Create care profile
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
        <div className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Appointments
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5c6d5f]">
              Keep upcoming visits visible so everyone in the care circle can plan ahead.
            </p>
            {activeProfileName ? <p className="mt-3 text-sm font-medium text-[#4A7A5C]">Active profile: {activeProfileName}</p> : null}
          </div>

          {resolvedProfileId ? (
            <Link
              href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(resolvedProfileId)}`}
              className="inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a]"
            >
              Add appointment
            </Link>
          ) : null}
        </div>
      </section>

      {isOnboarding ? (
        <section className="rounded-2xl border border-[#F2A97E]/40 bg-[#FDF3EC] px-5 py-4">
          <p className="text-sm font-semibold text-[#1A2E22]">Let's add your first appointment</p>
          <p className="mt-1 text-sm text-[#5C6D5F]">
            You said appointments were your biggest concern. Add upcoming visits here so nothing gets missed - dates, doctors, and reminders all in one place.
          </p>
        </section>
      ) : null}

      {profiles && profiles.length > 1 ? (
        <section className="flex flex-wrap gap-2">
          {profiles.map((profile) => {
            const selected = profile.id === resolvedProfileId;
            return (
              <Link
                key={profile.id}
                href={profileSelectHref(profile.id)}
                onClick={() => dispatch(setActiveProfileId(profile.id))}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  selected
                    ? 'border-[#7BAE8A] bg-[#EBF4EE] text-[#2d5c3d]'
                    : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
                }`}
              >
                {profile.fullName}
              </Link>
            );
          })}
        </section>
      ) : null}

      {resolvedProfileId ? (
        <>
          <nav className="flex gap-1 rounded-2xl border border-[#E8E0D8] bg-white p-1.5 shadow-sm">
            {[
              ['upcoming', 'Upcoming'],
              ['todos', 'To-Dos'],
              ['preventive', 'Preventive Care'],
            ].map(([tab, label]) => {
              const typedTab = tab as AppointmentTab;
              return (
                <Link
                  key={tab}
                  href={buildAppointmentsHref(resolvedProfileId, typedTab)}
                  className={`flex-1 rounded-xl px-2 py-2.5 text-center text-sm font-semibold transition ${
                    activeTab === typedTab ? 'bg-[#7BAE8A] text-white shadow-sm' : 'text-[#5C6D5F] hover:bg-[#F3EEE8]'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <section className="rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
            {activeTab === 'upcoming' ? (
              appointmentsError ? (
                <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                  We could not load appointments right now. Please refresh and try again.
                </p>
              ) : isAppointmentsLoading || isAppointmentsFetching ? (
                <p className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#5C6D5F]">Loading appointments...</p>
              ) : appointments && appointments.length > 0 ? (
                <AppointmentsCalendar profileId={resolvedProfileId} appointments={appointments} />
              ) : (
                <EmptyAppointments profileId={resolvedProfileId} profileName={activeProfileName} />
              )
            ) : null}

            {activeTab === 'todos' ? (
              todosError ? (
                <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                  We could not load tasks right now. Please refresh and try again.
                </p>
              ) : isTodosLoading ? (
                <p className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#5C6D5F]">Loading tasks...</p>
              ) : todos && todos.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <Link
                      href={`${todoRoutes.create}?profileId=${encodeURIComponent(resolvedProfileId)}`}
                      className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#F3EEE8]"
                    >
                      Add task
                    </Link>
                  </div>
                  <div className="grid gap-4 xl:grid-cols-2">
                    {todos.map((todo) => (
                      <TodoCard key={todo.id} todo={todo} />
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyTodos profileId={resolvedProfileId} />
              )
            ) : null}

            {activeTab === 'preventive' ? (
              preventiveCareError ? (
                <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                  We could not load preventive care reminders right now. Please refresh and try again.
                </p>
              ) : isPreventiveCareLoading ? (
                <p className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#5C6D5F]">Loading preventive care...</p>
              ) : (
                <PreventiveCareTab key={resolvedProfileId} profileId={resolvedProfileId} initialData={preventiveCare ?? []} />
              )
            ) : null}
          </section>
        </>
      ) : (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading the active profile...
        </section>
      )}
    </div>
  );
}
