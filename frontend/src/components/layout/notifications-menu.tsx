'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { appointmentRoutes, preventiveCareRoutes, todoRoutes } from '@/lib/routes';
import { useGetOverdueTodoCountQuery } from '@/store/api/todosApi';
import { useGetPreventiveCareAlertsQuery } from '@/store/api/preventiveCareApi';
import { useGetUpcomingAppointmentsQuery } from '@/store/api/appointmentsApi';

/**
 * What currently needs attention on this care profile.
 *
 * The bell used to carry a hardcoded "3" above a button that did nothing, so it said the same
 * thing to a caregiver with nothing outstanding and to one three weeks behind. There is no
 * notifications table behind this and none is invented: every line is counted from something
 * the app already tracks, which is why the number can be trusted and why dismissing one is
 * not offered — the way to clear a notice is to deal with the thing it points at.
 */
type Notice = {
  key: string;
  label: string;
  detail: string;
  href: string;
  tone: 'urgent' | 'due';
};

const APPOINTMENT_WINDOW_DAYS = 7;

function daysUntil(dateIso: string) {
  const target = new Date(dateIso);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86_400_000);
}

function whenLabel(days: number | null) {
  if (days === null) return 'date not set';
  if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} overdue`;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export function NotificationsMenu({ profileId }: { profileId: string | null }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const skip = !profileId;
  const { data: overdueTodos } = useGetOverdueTodoCountQuery(profileId ? { profileId } : undefined, {
    skip,
    pollingInterval: 300_000,
  });
  const { data: screenings } = useGetPreventiveCareAlertsQuery(
    { profileId: profileId ?? '' },
    { skip, pollingInterval: 300_000 },
  );
  // The window is sent as an explicit end date; the endpoint takes from/to, not a day count.
  const windowEnd = useMemo(() => {
    const end = new Date();
    end.setDate(end.getDate() + APPOINTMENT_WINDOW_DAYS);
    return end.toISOString();
  }, []);

  const { data: appointments } = useGetUpcomingAppointmentsQuery(
    profileId ? { profileId, to: windowEnd } : undefined,
    { skip, pollingInterval: 300_000 },
  );

  const notices = useMemo<Notice[]>(() => {
    const list: Notice[] = [];

    const overdueCount = overdueTodos?.count ?? 0;
    if (overdueCount > 0) {
      list.push({
        key: 'todos-overdue',
        label: `${overdueCount} care ${overdueCount === 1 ? 'task is' : 'tasks are'} overdue`,
        detail: 'Past their due date',
        href: todoRoutes.list,
        tone: 'urgent',
      });
    }

    for (const screening of screenings ?? []) {
      const days = screening.nextDueDate ? daysUntil(screening.nextDueDate) : null;
      list.push({
        key: `screening-${screening.id}`,
        label: screening.careType,
        detail: `Screening ${whenLabel(days)}`,
        href: preventiveCareRoutes.list,
        tone: days !== null && days < 0 ? 'urgent' : 'due',
      });
    }

    for (const appointment of appointments ?? []) {
      const days = daysUntil(appointment.appointmentDate);
      // Past appointments are history, not something to act on.
      if (days !== null && days < 0) continue;
      list.push({
        key: `appointment-${appointment.id}`,
        label: appointment.title,
        detail: `Appointment ${whenLabel(days)}`,
        href: appointmentRoutes.detail(appointment.id),
        tone: 'due',
      });
    }

    return list;
  }, [overdueTodos, screenings, appointments]);

  // Urgent first, so a bell showing one number opens on the thing that earned it.
  const ordered = useMemo(
    () => [...notices].sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'urgent' ? -1 : 1)),
    [notices],
  );

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const count = ordered.length;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={count > 0 ? `Notifications, ${count} needing attention` : 'Notifications, nothing needs attention'}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Notifications"
        className="relative inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#1A2E22] shadow-sm shadow-[#1A2E22]/[0.02] transition hover:border-[#D7E5DA] hover:bg-white"
      >
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {count > 0 ? (
          <span className="absolute -right-1 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#16803B] px-1 text-[11px] font-bold leading-none text-white">
            {count > 99 ? '99+' : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Notifications"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#E1EAE5] bg-white shadow-[0_18px_40px_rgba(26,46,34,0.14)]"
        >
          <div className="border-b border-[#EDF3EF] px-4 py-3">
            <p className="text-sm font-semibold text-[#1A2E22]">Needs attention</p>
            <p className="mt-0.5 text-xs text-[#789087]">
              {count === 0 ? 'Nothing outstanding on this profile.' : `${count} ${count === 1 ? 'item' : 'items'} on this profile.`}
            </p>
          </div>

          {count === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-[#789087]">You are all caught up.</p>
          ) : (
            <ul className="max-h-[22rem] overflow-y-auto">
              {ordered.map((notice) => (
                <li key={notice.key} className="border-b border-[#F2F6F3] last:border-0">
                  <Link
                    href={notice.href}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 px-4 py-3 transition hover:bg-[#F7FBF8]"
                  >
                    <span
                      aria-hidden
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notice.tone === 'urgent' ? 'bg-[#C9524A]' : 'bg-[#0B8738]'}`}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-[#1A2E22]">{notice.label}</span>
                      <span className="block text-xs text-[#789087]">{notice.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
