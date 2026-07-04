'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AppointmentsTable } from '@/components/appointments/appointments-table';
import { PreventiveCareTab } from '@/components/preventive-care/preventive-care-tab';
import { TodosTable } from '@/components/todos/todos-table';
import { TodoForm } from '@/components/todos/todo-form';
import { appointmentRoutes } from '@/lib/routes';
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

type AppointmentTab = 'upcoming' | 'todos' | 'preventive';
type TodoFilter = 'all' | Exclude<TodoStatus, 'cancelled'>;

function readTab(value: string | null): AppointmentTab {
  return value === 'todos' || value === 'preventive' ? value : 'upcoming';
}

function tabHref(profileId: string, tab: AppointmentTab) {
  return `/appointments?profileId=${encodeURIComponent(profileId)}&tab=${tab}`;
}

function EmptyAppointments({ profileId, canEdit }: { profileId: string; canEdit: boolean }) {
  return (
    <div className="flex min-h-[450px] flex-col items-center justify-center rounded-2xl border border-[#7BAE8A]/25 bg-white p-10 text-center shadow-sm">
      <span className="flex h-[84px] w-[84px] items-center justify-center rounded-3xl bg-[#EBF4EE] text-[#7BAE8A]"><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 11h16M8 15h8" /></svg></span>
      <h3 className="mt-8 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">No upcoming appointments</h3>
      <p className="mt-3 max-w-md text-base leading-7 text-[#5C6D5F]">Add your next appointment and your care circle<br className="hidden sm:block" /> will always know where you need to be.</p>
      {canEdit ? <Link href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`} className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-[#7BAE8A] px-8 py-3 text-sm font-semibold text-white shadow-sm"><span className="text-xl font-light">+</span>Schedule first appointment</Link> : <p className="mt-6 rounded-full border border-[#E8E0D8] bg-[#F9F6F2] px-4 py-2 text-sm font-semibold text-[#5C6D5F]">View-only access</p>}
    </div>
  );
}

function parseAppointmentTime(appointment: Appointment) {
  const parsed = new Date(appointment.appointmentDate);
  return Number.isNaN(parsed.getTime()) ? Number.POSITIVE_INFINITY : parsed.getTime();
}

function getAppointmentGroups(appointments: Appointment[] | undefined) {
  const now = Date.now();
  const sorted = [...(appointments ?? [])].sort((left, right) => parseAppointmentTime(left) - parseAppointmentTime(right));

  const upcoming = sorted.filter((appointment) => {
    const time = parseAppointmentTime(appointment);
    return time >= now && (appointment.status === 'upcoming' || appointment.status === 'pending');
  });

  const past = sorted
    .filter((appointment) => {
      const time = parseAppointmentTime(appointment);
      return appointment.status === 'completed' || (appointment.status !== 'cancelled' && time < now);
    })
    .sort((left, right) => parseAppointmentTime(right) - parseAppointmentTime(left));

  const cancelled = sorted
    .filter((appointment) => appointment.status === 'cancelled')
    .sort((left, right) => parseAppointmentTime(right) - parseAppointmentTime(left));

  return { upcoming, past, cancelled, all: sorted };
}

function AppointmentSection({
  title,
  description,
  appointments,
  canEdit,
}: {
  title: string;
  description: string;
  appointments: Appointment[];
  canEdit: boolean;
}) {
  if (appointments.length === 0) return null;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium text-[#1A2E22]">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-[#5C6D5F]">{description}</p>
      </div>
      <AppointmentsTable appointments={appointments} canEdit={canEdit} />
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
  const activeTab = readTab(searchParams.get('tab'));
  const queryProfileId = searchParams.get('profileId');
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
  const canEdit = activeProfile?.canEdit ?? true;
  const appointmentGroups = useMemo(() => getAppointmentGroups(appointments), [appointments]);

  return (
    <main className="mx-auto w-full max-w-3xl pb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Welluna</p>
      <h1 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">Your Appointments</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">Keep upcoming visits visible so everyone in the care circle can plan ahead.</p>

      {profilesError ? <p className="mt-6 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">We could not load the active care profile. Please refresh and try again.</p> : null}
      {profilesLoading ? <p className="mt-6 rounded-xl bg-white px-4 py-3 text-sm text-[#5C6D5F]">Loading appointments...</p> : null}

      {profileId ? (
        <>
          <nav className="mt-8 flex gap-1 rounded-2xl border border-[#E8E0D8] bg-white p-1.5 shadow-sm">
            {([['upcoming', 'Upcoming'], ['todos', 'To-Dos'], ['preventive', 'Preventive Care']] as const).map(([tab, label]) => <Link key={tab} href={tabHref(profileId, tab)} className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition ${activeTab === tab ? 'bg-[#7BAE8A] text-white shadow-sm' : 'text-[#5C6D5F] hover:bg-[#F3EEE8]'}`}>{label}</Link>)}
          </nav>

          {activeTab === 'upcoming' ? (
            <section className="mt-5 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><span className="h-1 w-16 rounded-full bg-[#F2A97E]" /><div className="flex flex-wrap gap-2">{appointmentGroups.all.length ? <button type="button" onClick={() => downloadAppointmentsCalendar(appointmentGroups.all, 'Welluna-appointments')} className="rounded-lg border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] shadow-sm hover:bg-[#EBF4EE]">Export PDF</button> : null}{canEdit ? <Link href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`} className="rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#4A7A5C]">Add appointment</Link> : <span className="rounded-lg border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F]">View-only access</span>}</div></div>
              {appointmentsError ? (
                <p className="rounded-xl bg-[#fdf4f2] p-4 text-sm text-[#9b4336]">We could not load appointments right now.</p>
              ) : appointmentsLoading || appointmentsFetching ? (
                <p className="rounded-xl bg-white p-4 text-sm text-[#5C6D5F]">Loading appointments...</p>
              ) : appointmentGroups.all.length ? (
                <div className="space-y-9">
                  {appointmentGroups.upcoming.length ? (
                    <AppointmentSection
                      title="Upcoming appointments"
                      description="Future appointments that are still active."
                      appointments={appointmentGroups.upcoming}
                      canEdit={canEdit}
                    />
                  ) : (
                    <EmptyAppointments profileId={profileId} canEdit={canEdit} />
                  )}
                  <AppointmentSection
                    title="Past appointments"
                    description="Appointments that have already passed or were marked completed."
                    appointments={appointmentGroups.past}
                    canEdit={canEdit}
                  />
                  <AppointmentSection
                    title="Cancelled appointments"
                    description="Cancelled appointments are kept separate from the upcoming list."
                    appointments={appointmentGroups.cancelled}
                    canEdit={canEdit}
                  />
                </div>
              ) : (
                <EmptyAppointments profileId={profileId} canEdit={canEdit} />
              )}
            </section>
          ) : null}

          {activeTab === 'todos' ? (
            <section className="mt-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">{([['all', 'All'], ['pending', 'Pending'], ['in_progress', 'In Progress'], ['completed', 'Completed']] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setTodoFilter(value)} className={`rounded-full border px-5 py-2 text-sm font-semibold ${todoFilter === value ? 'border-[#7BAE8A] bg-[#7BAE8A] text-white' : 'border-[#E8E0D8] bg-white text-[#5C6D5F]'}`}>{label}</button>)}</div>
                {canEdit ? <button type="button" onClick={() => setTaskModalOpen(true)} className="rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#4A7A5C]">+ Add task</button> : <span className="rounded-2xl border border-[#E8E0D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#5C6D5F]">View-only access</span>}
              </div>
              <div className="mt-7 min-h-[265px] rounded-2xl border border-[#E8E0D8] bg-white p-8 shadow-sm">
                {todosError ? <p className="text-sm text-[#9b4336]">We could not load tasks right now.</p> : todosLoading ? <p className="text-sm text-[#5C6D5F]">Loading tasks...</p> : filteredTodos.length ? <TodosTable todos={filteredTodos} /> : <div className="flex min-h-[200px] flex-col items-center justify-center text-center"><p className="text-base text-[#5C6D5F]">No tasks yet.</p>{canEdit ? <button type="button" onClick={() => setTaskModalOpen(true)} className="mt-6 rounded-2xl bg-[#7BAE8A] px-7 py-3 text-sm font-semibold text-white">Add first task</button> : <p className="mt-4 text-sm text-[#8A9A8D]">Your current role is view-only.</p>}</div>}
              </div>
            </section>
          ) : null}

          {activeTab === 'preventive' ? <section className="mt-7">{preventiveError ? <p className="rounded-xl bg-[#fdf4f2] p-4 text-sm text-[#9b4336]">We could not load preventive care reminders.</p> : preventiveLoading ? <p className="rounded-xl bg-white p-4 text-sm text-[#5C6D5F]">Loading preventive care...</p> : <PreventiveCareTab profileId={profileId} initialData={preventiveCare} />}</section> : null}
          <p className="mt-9 text-center"><Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">Back to dashboard</Link></p>
        </>
      ) : !profilesLoading && !profilesError ? <p className="mt-8 text-sm text-[#5C6D5F]">Preparing your care profile...</p> : null}

      {taskModalOpen && profileId ? <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4"><button type="button" aria-label="Close task form" onClick={() => setTaskModalOpen(false)} className="absolute inset-0 bg-black/30 backdrop-blur-sm" /><div className="relative max-h-[90vh] w-full max-w-[760px] overflow-y-auto bg-white p-9 shadow-2xl"><h2 className="mb-7 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">Add task</h2><TodoForm mode="create" profileId={profileId} onSaved={() => setTaskModalOpen(false)} /></div></div> : null}
    </main>
  );
}
