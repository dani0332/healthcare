'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import { useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import {
  selectActiveProfileId,
  selectProfileSelectionSettled,
  setActiveProfileFallback,
  setActiveProfileId,
} from '@/store/slices/profileSlice';
import type { Appointment } from '@/types/appointments';
import type { Todo } from '@/types/todos';
import { parseCalendarDate } from '@/lib/date';
import { DashboardPhase3 } from './dashboard-cards';
import { BloodPressureWarning } from './blood-pressure-warning';
import type { DashboardAppointment } from './dashboard-card-types';
import { formatDashboardDay, sameDay } from '@/lib/dashboard-date';

/** How far ahead the Upcoming Appointments card looks, counting today as day one. */
const UPCOMING_APPOINTMENT_DAYS = 7;

function firstName(name: string | null | undefined) {
  const trimmed = name?.trim();
  if (!trimmed) return 'there';
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

function formatAppointmentTime(appointment: Appointment) {
  if (appointment.appointmentTime) {
    const [hours, minutes] = appointment.appointmentTime.split(':').map(Number);
    const time = new Date(2000, 0, 1, hours, minutes);
    if (!Number.isNaN(time.getTime())) {
      return time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
  }

  const date = new Date(appointment.appointmentDate);
  return Number.isNaN(date.getTime())
    ? 'Time not listed'
    : date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function toDashboardAppointment(appointment: Appointment, day?: string): DashboardAppointment {
  return {
    id: appointment.id,
    date: day,
    time: formatAppointmentTime(appointment),
    title: appointment.doctorName?.trim() || 'Doctor not listed',
    detail: appointment.title,
    location: appointment.location?.trim() || 'Location not listed',
    status: appointment.status === 'upcoming' ? 'Confirmed' : 'Scheduled',
  };
}

/**
 * A care task as a row in the Upcoming card.
 *
 * Tasks are due on a date, not at a time, so the time column carries the priority instead of
 * a fabricated "12:00 AM" — which is what a date-only value renders as, and which would read
 * as a midnight appointment. The location is left empty rather than filled with "Location
 * not listed": a task does not have one, and saying so is noise.
 */
function toDashboardTask(todo: Todo, now: Date): DashboardAppointment {
  // Not `new Date(todo.dueDate)`: that reads a date-only value as UTC midnight and writes
  // the day before for any reader west of Greenwich. See `parseCalendarDate`.
  const due = parseCalendarDate(todo.dueDate) ?? new Date(NaN);

  return {
    id: todo.id,
    date: formatDashboardDay(due, now),
    time: todo.priority === 'high' ? 'High priority' : todo.priority === 'low' ? 'Low priority' : 'Due',
    title: todo.title,
    detail: todo.assignedToName?.trim() || todo.description?.trim() || 'Care task',
    location: '',
    status: 'Care task',
    kind: 'task',
  };
}

function EmptyDashboard() {
  return (
    <section className="rounded-[1.75rem] border border-[#DDE7E1] bg-white p-8 text-center shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <h2 className="font-body text-3xl text-[#1A2E22]">Create your first care profile</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#5C6D5F]">
        Add a profile to unlock medications, appointments, emergency details, vitals, and reminders.
      </p>
      <Link href={profileRoutes.create} className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25">
        Add care profile
      </Link>
    </section>
  );
}

export function DashboardSummary() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const activeProfileId = useAppSelector(selectActiveProfileId);

  const { data: profiles, isLoading: profilesLoading, isError: profilesError } = useGetProfilesQuery(undefined, {
    skip: user?.isAdmin === true,
  });

  const queryProfileId = searchParams.get('profileId');
  const selectionSettled = useAppSelector(selectProfileSelectionSettled);
  const resolvedProfileId = useMemo(() => {
    if (!profiles?.length) return null;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) return queryProfileId;
    if (activeProfileId && profiles.some((profile) => profile.id === activeProfileId)) return activeProfileId;
    return profiles[0]?.id ?? null;
  }, [activeProfileId, profiles, queryProfileId]);

  useEffect(() => {
    if (user?.isAdmin) {
      router.replace(authRoutes.adminDashboard);
    }
  }, [router, user?.isAdmin]);

  useEffect(() => {
    if (!profiles?.length || !resolvedProfileId) return;

    // Only a profile named in the URL counts as the user's own choice. Anything else is us
    // picking one to have something to render, and dispatching that as a deliberate switch
    // is what stopped the account's default profile from ever being applied.
    const namedByUser = queryProfileId === resolvedProfileId;
    if (activeProfileId !== resolvedProfileId) {
      dispatch(
        namedByUser ? setActiveProfileId(resolvedProfileId) : setActiveProfileFallback(resolvedProfileId),
      );
    }

    /*
      Hold the address bar until the profile question is settled.

      Stamping an automatic pick into the URL made that pick look deliberate from the next
      render on -- the app wrote down its own guess and then read it back as the user's
      instruction, so the default profile lost on the first load and lost again on every
      load afterwards. Waiting costs a render and means the id that lands here is the one
      the account actually asked for.

      The gate is deliberately stricter than "the preferences arrived": the default is
      applied by whichever of `setProfiles` and `setDefaultProfileId` runs last, so there is
      a moment where the preferences are known and the selection is still the automatic one.
      See `selectProfileSelectionSettled`.
    */
    if (selectionSettled && queryProfileId !== resolvedProfileId) {
      const next = new URLSearchParams(searchParams.toString());
      next.set('profileId', resolvedProfileId);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }
  }, [
    activeProfileId,
    dispatch,
    pathname,
    profiles,
    queryProfileId,
    resolvedProfileId,
    router,
    searchParams,
    selectionSettled,
  ]);

  const activeProfile = profiles?.find((profile) => profile.id === resolvedProfileId) ?? null;

  const { data: appointments } = useGetAppointmentsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: vitals } = useGetVitalsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, limit: 50 } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  // The Upcoming card carries care tasks as well as visits, so the week has to be assembled
  // from both lists rather than from appointments alone.
  const { data: todos } = useGetTodosQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );

  if (user?.isAdmin) return null;

  if (profilesError) {
    return (
      <p className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
        We could not load care profiles right now. Refresh the page or try again shortly.
      </p>
    );
  }

  if (profilesLoading) {
    return <section className="rounded-2xl border border-[#DDE7E1] bg-white p-6 text-sm text-[#5C6D5F]">Loading dashboard...</section>;
  }

  if (!profiles?.length || !resolvedProfileId || !activeProfile) {
    return <EmptyDashboard />;
  }

  const now = new Date();
  const caregiverName = user?.fullName?.trim() || user?.email?.split('@')[0] || 'Caregiver';

  const scheduled = (appointments ?? []).filter(
    (appointment) => appointment.status === 'upcoming' || appointment.status === 'pending',
  );

  // Today's Summary speaks only about today, so it keeps its own narrower list. Widening the
  // one array to a week would have silently turned "2 appointments due today" into a count
  // of the whole week.
  const todayDashboardAppointments = scheduled
    .filter((appointment) => sameDay(new Date(appointment.appointmentDate), now))
    .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate))
    .map((appointment) => toDashboardAppointment(appointment));

  // The window opens at midnight rather than at the current moment: a caregiver checking in
  // at nine in the evening still needs to see this morning's visit to know whether it
  // happened. It closes seven days out, counting today.
  const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const windowEnd = new Date(windowStart);
  windowEnd.setDate(windowEnd.getDate() + UPCOMING_APPOINTMENT_DAYS);

  const weekAppointments = scheduled.filter((appointment) => {
    const date = new Date(appointment.appointmentDate);
    return !Number.isNaN(date.getTime()) && date >= windowStart && date < windowEnd;
  });

  // Open care tasks falling in the same window. Completed and cancelled ones are left out:
  // the card answers "what is still to be done", and a finished task is not that.
  const weekTasks = (todos ?? []).filter((todo) => {
    if (todo.status !== 'pending' && todo.status !== 'in_progress') return false;
    if (!todo.dueDate) return false;
    const due = parseCalendarDate(todo.dueDate);
    return due !== null && due >= windowStart && due < windowEnd;
  });

  const weekDashboardAppointments = [
    ...weekAppointments.map((appointment) => ({
      sortKey: new Date(appointment.appointmentDate).getTime(),
      row: toDashboardAppointment(appointment, formatDashboardDay(new Date(appointment.appointmentDate), now)),
    })),
    ...weekTasks.map((todo) => ({
      sortKey: parseCalendarDate(todo.dueDate)?.getTime() ?? 0,
      row: toDashboardTask(todo, now),
    })),
  ]
    .sort((a, b) => a.sortKey - b.sortKey)
    .map((entry) => entry.row)
    // One row per record. Two sources feeding one list is exactly where a repeated entry
    // would come from, and a caregiver seeing the same task twice has no way to tell whether
    // there are really two of them.
    .filter((row, index, rows) => !row.id || rows.findIndex((other) => other.id === row.id) === index);

  // Scheduled appointments the window hides — almost always ones that have passed. The card
  // reports the number so an empty week reads as "nothing due" rather than "nothing here",
  // which is how the empty state was being read.
  // Counts appointments only: it explains an empty week of *visits*, and folding tasks in
  // would make the sentence about appointments report a number that is not about them.
  const outsideWindowAppointments = scheduled.length - weekAppointments.length;

  const vitalItems = vitals?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 font-body">
      {/* Above the cards: an elevated reading is the thing to notice first, and below them
          it would be under the fold. */}
      <BloodPressureWarning profileId={resolvedProfileId} vitals={vitalItems} />
      <DashboardPhase3
        name={firstName(caregiverName)}
        profileId={resolvedProfileId}
        todayAppointments={todayDashboardAppointments}
        upcomingAppointments={weekDashboardAppointments}
        upcomingDays={UPCOMING_APPOINTMENT_DAYS}
        outsideWindowAppointments={Math.max(0, outsideWindowAppointments)}
        latestVital={vitalItems[0] ?? null}
      />
    </div>
  );
}
