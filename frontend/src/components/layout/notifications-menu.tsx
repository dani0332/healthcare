'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appointmentRoutes, circleRoutes, todoRoutes } from '@/lib/routes';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import { useGetUpcomingAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetNotificationReadsQuery, useMarkNotificationsReadMutation } from '@/store/api/notificationsApi';

/**
 * What currently needs attention on this care profile.
 *
 * The bell used to carry a hardcoded "3" above a button that did nothing. It then counted
 * real work but had no idea what had been seen, so the number never moved until the
 * underlying task was dealt with — reading a notice changed nothing, and the count came back
 * identical on every refresh.
 *
 * There is still no notifications table and none is invented: each notice is derived from
 * something the app already tracks, which is why the number can be trusted. What is stored is
 * the read side, keyed by notice, per user — so the badge drops when something is opened and
 * stays down across refreshes and sessions.
 *
 * Preventive-care screenings are deliberately not here. They are scheduled months out and
 * every profile has several, so they filled the bell with things that were not due for
 * weeks and buried the overdue task underneath.
 */
type Notice = {
  key: string;
  label: string;
  detail: string;
  href: string;
  tone: 'urgent' | 'due';
};

const APPOINTMENT_WINDOW_DAYS = 7;

/**
 * How long a newly accepted invitation stays in the bell.
 *
 * Long enough that somebody who invites on a Friday still sees it on Monday, short enough
 * that the bell does not become a membership list.
 */
const INVITE_ACCEPTED_WINDOW_DAYS = 14;

/** "Viewer", "Editor", "Admin" -- what the notice says this person can now do. */
function roleLabel(member: { roleName?: string | null; roleSlug?: string; role?: string }) {
  const slug = member.roleName?.trim() || member.roleSlug || member.role || 'member';
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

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

  /**
   * Individual overdue tasks, not a count.
   *
   * The bell used to carry one aggregate row saying "3 care tasks are overdue". There is no
   * way to mark that read: read it at three and it would stay hidden at four, or re-appear
   * on every change. One notice per task is the only version where reading means something.
   */
  const { data: todos } = useGetTodosQuery(profileId ? { profileId, overdueOnly: true } : undefined, {
    skip,
    pollingInterval: 300_000,
  });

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

  /**
   * Who joined this care circle recently.
   *
   * Only fetched for somebody who can manage the circle: this notice is for the person who
   * sent the invitation and the profile's admins, and a Viewer has no business being told
   * who else was let in. The server refuses the request for anybody else in any case.
   */
  const { can } = useProfilePermissions(profileId ?? undefined);
  const canSeeCircle = can('circle.add');
  const { data: circleMembers } = useGetCircleMembersQuery(profileId ?? '', {
    skip: skip || !canSeeCircle,
    pollingInterval: 300_000,
  });
  const { data: profiles } = useGetProfilesQuery();
  const profileName = profiles?.find((profile) => profile.id === profileId)?.fullName ?? 'this care profile';

  const { data: reads } = useGetNotificationReadsQuery(profileId ? { profileId } : undefined, { skip });
  const [markRead] = useMarkNotificationsReadMutation();

  const readKeys = useMemo(() => new Set(reads?.keys ?? []), [reads?.keys]);

  const notices = useMemo<Notice[]>(() => {
    const list: Notice[] = [];

    for (const todo of todos ?? []) {
      if (todo.status === 'completed' || todo.status === 'cancelled') continue;
      const days = todo.dueDate ? daysUntil(todo.dueDate) : null;
      list.push({
        key: `todo-${todo.id}`,
        label: todo.title,
        detail: `Care task ${whenLabel(days)}`,
        href: todoRoutes.detail(todo.id),
        tone: 'urgent',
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

    for (const member of circleMembers ?? []) {
      if (!member.inviteAccepted || !member.inviteAcceptedAt) continue;
      const days = daysUntil(member.inviteAcceptedAt);
      if (days === null || days < -INVITE_ACCEPTED_WINDOW_DAYS) continue;

      list.push({
        key: `circle-accepted-${member.id}`,
        label: `${member.fullName?.trim() || member.email} accepted your invitation`,
        detail: `Now has ${roleLabel(member)} access to ${profileName}`,
        href: circleRoutes.list,
        tone: 'due',
      });
    }

    return list;
  }, [appointments, circleMembers, profileName, todos]);

  // Urgent first, then unread before read, so a bell showing one number opens on the thing
  // that earned it rather than on something already dealt with.
  const ordered = useMemo(() => {
    const weight = (notice: Notice) => (readKeys.has(notice.key) ? 2 : 0) + (notice.tone === 'urgent' ? 0 : 1);
    return [...notices].sort((a, b) => weight(a) - weight(b));
  }, [notices, readKeys]);

  const unread = useMemo(() => ordered.filter((notice) => !readKeys.has(notice.key)), [ordered, readKeys]);

  const markNoticesRead = useCallback(
    (keys: string[]) => {
      if (!profileId || keys.length === 0) return;
      void markRead({ keys, profileId });
    },
    [markRead, profileId],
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

  const count = unread.length;
  const total = ordered.length;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications, nothing unread'}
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
          <div className="flex items-start justify-between gap-3 border-b border-[#EDF3EF] px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1A2E22]">Needs attention</p>
              <p className="mt-0.5 text-xs text-[#789087]">
                {total === 0
                  ? 'Nothing outstanding on this profile.'
                  : count === 0
                    ? `${total} ${total === 1 ? 'item' : 'items'}, all read.`
                    : `${count} unread of ${total}.`}
              </p>
            </div>
            {count > 0 ? (
              <button
                type="button"
                onClick={() => markNoticesRead(unread.map((notice) => notice.key))}
                className="shrink-0 text-xs font-semibold text-[#108135] hover:underline"
              >
                Mark all read
              </button>
            ) : null}
          </div>

          {total === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-[#789087]">You are all caught up.</p>
          ) : (
            <ul className="max-h-[22rem] overflow-y-auto">
              {ordered.map((notice) => {
                const isRead = readKeys.has(notice.key);
                return (
                  <li key={notice.key} className="border-b border-[#F2F6F3] last:border-0">
                    <Link
                      href={notice.href}
                      onClick={() => {
                        // Opening it is reading it. The badge drops before the navigation
                        // completes, because the mutation patches the cache optimistically.
                        markNoticesRead([notice.key]);
                        setOpen(false);
                      }}
                      className={`flex items-start gap-3 px-4 py-3 transition hover:bg-[#F7FBF8] ${isRead ? 'opacity-55' : ''}`}
                    >
                      <span
                        aria-hidden
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          isRead ? 'bg-[#C7D3CB]' : notice.tone === 'urgent' ? 'bg-[#C9524A]' : 'bg-[#0B8738]'
                        }`}
                      />
                      <span className="min-w-0">
                        <span className={`block truncate text-sm text-[#1A2E22] ${isRead ? 'font-normal' : 'font-medium'}`}>
                          {notice.label}
                        </span>
                        <span className="block text-xs text-[#789087]">{notice.detail}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
