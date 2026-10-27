'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AppointmentsCalendar } from '@/components/appointments/appointments-calendar';
import { CalendarSubscribePanel } from '@/components/appointments/calendar-subscribe-panel';
import { AppointmentsOverview } from '@/components/appointments/appointments-overview';
import { AppointmentsTable } from '@/components/appointments/appointments-table';
import { PreventiveCareTab } from '@/components/preventive-care/preventive-care-tab';
import { SkeletonAnnounce, SkeletonCardGrid } from '@/components/shared/skeleton';
import { CareTaskGrid } from '@/components/todos/care-task-grid';
import { TodoForm } from '@/components/todos/todo-form';
import { appointmentRoutes } from '@/lib/routes';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { downloadAppointmentsCalendar } from '@/lib/calendar';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetPreventiveCareQuery } from '@/store/api/preventiveCareApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { Appointment } from '@/types/appointments';
import type { TodoStatus } from '@/types/todos';

type AppointmentTab = 'upcoming' | 'calendar' | 'todos' | 'preventive';
type AppointmentStatusFilter = 'all' | 'completed' | 'cancelled';
type TodoFilter = 'all' | Exclude<TodoStatus, 'cancelled'>;

function readTab(value: string | null): AppointmentTab {
  return value === 'calendar' || value === 'todos' || value === 'preventive' ? value : 'upcoming';
}

function tabHref(profileId: string, tab: AppointmentTab) {
  return `/appointments?profileId=${encodeURIComponent(profileId)}&tab=${tab}`;
}

function EmptyAppointments({ profileId, canEdit }: { profileId: string; canEdit: boolean }) {
  return (
    <div className="flex min-h-[450px] flex-col items-center justify-center rounded-xl border border-[#DCE8E0] bg-white p-10 text-center shadow-sm">
      <span className="flex h-[84px] w-[84px] items-center justify-center rounded-3xl bg-[#EBF4EE] text-[#3B6B4E]"><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 11h16M8 15h8" /></svg></span>
      <h3 className="mt-8 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">No upcoming appointments</h3>
      <p className="mt-3 max-w-md text-base leading-7 text-[#5C6D5F]">Add your next appointment and your care circle<br className="hidden sm:block" /> will always know where you need to be.</p>
      {canEdit ? <Link href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`} className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"><span className="text-xl font-light">+</span>Schedule first appointment</Link> : <p className="mt-6 rounded-lg border border-[#DCE8E0] bg-[#F7FBF8] px-4 py-2 text-sm font-semibold text-[#5C6D5F]">View-only access</p>}
    </div>
  );
}

function parseAppointmentTime(appointment: Appointment) {
  const parsed = new Date(appointment.appointmentDate);
  return Number.isNaN(parsed.getTime()) ? Number.POSITIVE_INFINITY : parsed.getTime();
}

function getFilteredAppointments(appointments: Appointment[] | undefined, filter: AppointmentStatusFilter) {
  const sorted = [...(appointments ?? [])].sort((left, right) => parseAppointmentTime(left) - parseAppointmentTime(right));

  if (filter === 'completed') {
    return sorted.filter((appointment) => appointment.status === 'completed');
  }

  if (filter === 'cancelled') {
    return sorted.filter((appointment) => appointment.status === 'cancelled');
  }

  return sorted;
}

export default function AppointmentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeTab = readTab(searchParams.get('tab'));
  const queryProfileId = searchParams.get('profileId');
  const [appointmentFilter, setAppointmentFilter] = useState<AppointmentStatusFilter>('all');
  const [todoFilter, setTodoFilter] = useState<TodoFilter>('all');
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const { data: profiles, isLoading: profilesLoading, isError: profilesError } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });
  const profileId = useMemo(() => {
    if (!profiles?.length) return null;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) return queryProfileId;
    if (activeProfileId && profiles.some((profile) => profile.id === activeProfileId)) return activeProfileId;
    return profiles[0]?.id ?? null;
  }, [activeProfileId, profiles, queryProfileId]);

  useEffect(() => {
    if (!profileId) return;
    dispatch(setActiveProfileId(profileId));
    if (queryProfileId !== profileId) router.replace(tabHref(profileId, activeTab), { scroll: false });
  }, [activeTab, dispatch, profileId, queryProfileId, router]);

  const { data: appointments, isLoading: appointmentsLoading, isFetching: appointmentsFetching, isError: appointmentsError } = useGetAppointmentsQuery(profileId ? { profileId } : undefined, { skip: !profileId });
  const { data: todos = [], isLoading: todosLoading, isError: todosError } = useGetTodosQuery(profileId ? { profileId } : undefined, { skip: !profileId || activeTab !== 'todos' });
  const { data: preventiveCare = [], isLoading: preventiveLoading, isError: preventiveError } = useGetPreventiveCareQuery(profileId ?? '', { skip: !profileId || activeTab !== 'preventive' });

  const filteredTodos = todos.filter((todo) => todoFilter === 'all' || todo.status === todoFilter);
  const activeProfile = profiles?.find((profile) => profile.id === profileId);
  // This page shows appointments, care tasks and preventive care, so it needs the
  // permissions of all three rather than one flag standing in for every control on it.
  const { can } = useProfilePermissions(activeProfile?.id);
  const canAddAppointment = can('appointments.add');
  const canEditAppointment = can('appointments.edit');
  const canDeleteAppointment = can('appointments.delete');
  const canAddTask = can('todos.add');
  const canEditTask = can('todos.edit');
  const canDeleteTask = can('todos.delete');
  const filteredAppointments = useMemo(() => getFilteredAppointments(appointments, appointmentFilter), [appointments, appointmentFilter]);
  const allAppointments = useMemo(() => getFilteredAppointments(appointments, 'all'), [appointments]);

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
        <h1 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">Your Appointments</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">Keep upcoming visits visible so everyone in the care circle can plan ahead.</p>

      {profilesError ? <p className="mt-6 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">We could not load the active care profile. Please refresh and try again.</p> : null}
      {profilesLoading ? <p className="mt-6 rounded-xl bg-white px-4 py-3 text-sm text-[#5C6D5F]">Loading appointments...</p> : null}

      {profileId ? (
        <>
          <nav className="mt-8 flex gap-1 rounded-xl border border-[#DCE8E0] bg-white p-1.5 shadow-sm">
            {([['upcoming', 'Upcoming'], ['calendar', 'Calendar'], ['todos', 'To-Dos'], ['preventive', 'Preventive Care']] as const).map(([tab, label]) => <Link key={tab} href={tabHref(profileId, tab)} className={`flex-1 rounded-lg py-2.5 text-center text-sm font-semibold transition ${activeTab === tab ? 'bg-[#0B8738] text-white shadow-sm' : 'text-[#5C6D5F] hover:bg-[#F1F8F3]'}`}>{label}</Link>)}
          </nav>

          {activeTab === 'upcoming' ? (
            <section className="mt-5 rounded-xl border border-[#DCE8E0] bg-linear-to-br from-white to-[#F7FBF8] p-6 shadow-sm sm:p-8">
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><span className="h-1 w-16 rounded-full bg-[#F2A97E]" /><div className="flex flex-wrap gap-2">{allAppointments.length ? <button type="button" onClick={() => downloadAppointmentsCalendar(allAppointments, 'Welluna-appointments')} className="rounded-lg border border-[#B8D9C2] bg-white px-4 py-2 text-sm font-semibold text-[#0B8738] shadow-sm transition hover:bg-[#F1F8F3]">Export calendar (.ics)</button> : null}{canAddAppointment ? <Link href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`} className="rounded-lg bg-[#0B8738] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25">Add appointment</Link> : <span className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F]">View-only access</span>}</div></div>
              {appointmentsError ? (
                <p className="rounded-xl bg-[#fdf4f2] p-4 text-sm text-[#9b4336]">We could not load appointments right now.</p>
              ) : appointmentsLoading || appointmentsFetching ? (
                <p className="rounded-xl bg-white p-4 text-sm text-[#5C6D5F]">Loading appointments...</p>
              ) : allAppointments.length ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap gap-2">
                    {([
                      ['all', 'All'],
                      ['completed', 'Completed'],
                      ['cancelled', 'Cancelled'],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setAppointmentFilter(value)}
                        className={`rounded-lg border px-5 py-2 text-sm font-semibold transition ${
                          appointmentFilter === value
                            ? 'border-[#0B8738] bg-[#0B8738] text-white'
                            : 'border-[#DCE8E0] bg-white text-[#5C6D5F] hover:border-[#0B8738]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {filteredAppointments.length ? (
                    <AppointmentsTable appointments={filteredAppointments} canEdit={canEditAppointment} canDelete={canDeleteAppointment} />
                  ) : (
                    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-8 text-center text-sm text-[#5C6D5F] shadow-sm">
                      No {appointmentFilter === 'all' ? '' : appointmentFilter} appointments found.
                    </div>
                  )}
                </div>
              ) : (
                <EmptyAppointments profileId={profileId} canEdit={canAddAppointment} />
              )}
            </section>
          ) : null}

          {activeTab === 'calendar' ? (
            <section className="mt-5">
              <AppointmentsCalendar
                appointments={allAppointments}
                profileId={profileId}
                canAdd={canAddAppointment}
                isLoading={appointmentsLoading || appointmentsFetching}
                isError={appointmentsError}
              />
            </section>
          ) : null}

          {activeTab === 'todos' ? (
            <section className="mt-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['all', 'All'],
                      ['pending', 'Pending'],
                      ['in_progress', 'In progress'],
                      ['completed', 'Completed'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={todoFilter === value}
                      onClick={() => setTodoFilter(value)}
                      className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                        todoFilter === value
                          ? 'border-[#0B8738] bg-[#0B8738] text-white'
                          : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {canAddTask ? (
                  <button
                    type="button"
                    onClick={() => setTaskModalOpen(true)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08712F]"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                    </svg>
                    Add task
                  </button>
                ) : (
                  <span className="inline-flex h-11 items-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F]">
                    View-only access
                  </span>
                )}
              </div>
              <div className="mt-7">
                {todosError ? (
                  <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
                    We could not load tasks right now.
                  </p>
                ) : todosLoading ? (
                  <>
                    <SkeletonAnnounce label="Loading tasks" />
                    <SkeletonCardGrid count={2} />
                  </>
                ) : filteredTodos.length ? (
                  /* The same grid the Care Tasks page renders, so a task reads identically
                     in both places and only has to be changed once. */
                  <CareTaskGrid todos={filteredTodos} canEdit={canEditTask} canDelete={canDeleteTask} />
                ) : (
                  <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-[#DCE8E0] bg-white px-6 py-10 text-center">
                    <p className="text-base font-semibold text-[#1A2E22]">No tasks yet</p>
                    <p className="mt-2 max-w-sm text-sm leading-6 text-[#789087]">
                      Tasks added here appear on the Care Tasks page too.
                    </p>
                    {canAddTask ? (
                      <button
                        type="button"
                        onClick={() => setTaskModalOpen(true)}
                        className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
                      >
                        Add first task
                      </button>
                    ) : (
                      <p className="mt-4 text-sm text-[#8A9A8D]">Your current role is view-only.</p>
                    )}
                  </div>
                )}
              </div>
            </section>
          ) : null}

          {activeTab === 'preventive' ? <section className="mt-7">{preventiveError ? <p className="rounded-xl bg-[#fdf4f2] p-4 text-sm text-[#9b4336]">We could not load preventive care reminders.</p> : preventiveLoading ? <p className="rounded-xl bg-white p-4 text-sm text-[#5C6D5F]">Loading preventive care...</p> : <PreventiveCareTab profileId={profileId} initialData={preventiveCare} />}</section> : null}
          <p className="mt-9 text-center"><Link href="/dashboard" className="text-sm font-medium text-[#315C42] hover:underline">Back to dashboard</Link></p>
        </>
      ) : !profilesLoading && !profilesError ? <p className="mt-8 text-sm text-[#5C6D5F]">Preparing your care profile...</p> : null}

      </section>

      {taskModalOpen && profileId ? <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4"><button type="button" aria-label="Close task form" onClick={() => setTaskModalOpen(false)} className="absolute inset-0 bg-black/30 backdrop-blur-sm" /><div className="relative max-h-[90vh] w-full max-w-[760px] overflow-y-auto bg-white p-9 shadow-2xl"><h2 className="mb-7 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">Add task</h2><TodoForm mode="create" profileId={profileId} onSaved={() => setTaskModalOpen(false)} /></div></div> : null}
    </main>
  );
}
