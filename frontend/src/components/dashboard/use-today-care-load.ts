'use client';

import { useEffect, useMemo, useState } from 'react';
import { useListProfileDosesQuery } from '@/store/api/medicationsApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import type { MedicationDose } from '@/types/medications';
import type { Todo } from '@/types/todos';

/** How long a dose nobody actioned stays on the dashboard after its time has passed. */
export const MISSED_DOSE_WINDOW_MS = 24 * 60 * 60 * 1000;

/** The browser's current date as `YYYY-MM-DD`. `toISOString` would give UTC's date, not this one. */
export function todayDateKey(now: Date = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** The same calendar date, read in a named zone. */
export function dateKeyInZone(instant: Date, timeZone: string) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
  } catch {
    // An unknown zone should not take the dashboard down with it.
    return todayDateKey(instant);
  }
}

/**
 * Does this dose belong on the dashboard?
 *
 * Exported so the rule can be tested on its own, and so the card and the summary beside it
 * cannot drift apart on what "due today" means.
 *
 * Two things qualify, and only two:
 *
 * - a dose scheduled for **today**, in the care profile's zone, that nobody has actioned;
 * - a dose whose time has passed within the last **24 hours** and that nobody has actioned.
 *
 * Taken and skipped doses are gone from here the moment they are recorded — they have
 * moved to the log, which is where "what happened" lives. The dashboard answers the other
 * question: what still needs doing. Keeping an actioned dose on the list is what produced
 * the row that said "Due" after somebody had just marked it taken.
 */
export function belongsOnDashboard(dose: MedicationDose, timeZone: string, now: Date) {
  if (dose.takenAt || dose.skipped) return false;
  // An ad-hoc dose has no slot, and comes into existence already taken. It is never due.
  if (!dose.scheduledAt) return false;

  const scheduled = new Date(dose.scheduledAt);
  if (Number.isNaN(scheduled.getTime())) return false;

  if (dateKeyInZone(scheduled, timeZone) === dateKeyInZone(now, timeZone)) return true;

  const age = now.getTime() - scheduled.getTime();
  return age > 0 && age < MISSED_DOSE_WINDOW_MS;
}

export type TodayCareLoad = {
  /** What the dashboard shows: still outstanding, and still inside the window. */
  doses: MedicationDose[];
  /** Every dose scheduled for today, actioned or not — the denominator of the day's ratio. */
  todayDoses: MedicationDose[];
  /** Today's open care tasks. */
  careTasks: Todo[];
  /** Doses plus tasks. */
  total: number;
  /** Today's doses that have been taken. */
  completed: number;
  /** Still needing someone to do something. */
  outstanding: number;
  /** The zone the day was resolved in — the care profile owner's. */
  timezone: string;
  isLoading: boolean;
};

/**
 * One answer to "what is due today", for every card that shows a number about today.
 *
 * Today's Summary said "1 medication due today" while the list beside it said "0 of 4
 * completed". They were asking two different questions of two different endpoints: the
 * summary counted `upcoming-doses` minus the missed ones, the list counted the same
 * endpoint's rows unfiltered. Neither number was wrong on its own terms and nobody could
 * tell which to believe.
 *
 * Both now come from here, so they cannot disagree.
 *
 * `medications/doses` rather than `upcoming-doses`, because `upcoming-doses` returns only
 * unactioned rows — a dose, once taken, disappears from it, and the day's ratio needs the
 * taken ones to count.
 *
 * The window asked for is **yesterday to today**, not today alone: a dose missed at nine
 * last night is still worth acting on at seven this morning, and asking only for today
 * would have hidden it. Which of those rows actually belongs on the dashboard is decided by
 * `belongsOnDashboard`, against the zone the server says it resolved the days in.
 */
export function useTodayCareLoad(profileId: string | null): TodayCareLoad {
  /**
   * A clock that moves.
   *
   * Everything here is relative to "now": which day it is, and whether a missed dose is
   * still inside its 24 hours. Reading `new Date()` once per render meant a dashboard left
   * open overnight kept yesterday's list, and a dose that aged past the window stayed until
   * somebody reloaded. A minute is finer than any boundary this measures.
   */
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  /**
   * Which zone to date the request in.
   *
   * A chicken-and-egg: `start` and `end` are calendar dates the **server** resolves in the
   * care profile's zone, but the client cannot know that zone until it has asked. So the
   * first request is dated in the reader's own zone — right for everybody in the same place
   * as the person they care for — and the response names the real one. If they differ, the
   * dates are recomputed and RTK Query issues exactly one more request.
   *
   * The alternative was to widen the window to four days to cover every possible offset,
   * which asks for twice the rows on every load, for every user, to serve the minority whose
   * care profile is in another country. One extra request for that minority is the cheaper
   * trade.
   */
  const [zoneHint, setZoneHint] = useState<string | null>(null);
  const zone = zoneHint ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';

  const today = dateKeyInZone(now, zone);
  const yesterday = dateKeyInZone(new Date(now.getTime() - 86_400_000), zone);

  const { data: doseData, isLoading: dosesLoading } = useListProfileDosesQuery(
    // 50 is the endpoint's ceiling. Rows come back newest first, so a regimen large enough
    // to overflow two days loses yesterday's tail rather than today's doses — the right end
    // to lose, since yesterday's only matter while they are inside the 24-hour window.
    { profileId: profileId as string, start: yesterday, end: today, limit: 50 },
    { skip: !profileId },
  );

  const reportedZone = doseData?.timezone;
  useEffect(() => {
    if (reportedZone && reportedZone !== zoneHint) setZoneHint(reportedZone);
  }, [reportedZone, zoneHint]);

  const { data: todos, isLoading: todosLoading } = useGetTodosQuery(profileId ? { profileId } : undefined, {
    skip: !profileId,
  });

  return useMemo(() => {
    // The profile owner's zone, as the server resolved it. Falling back to the reader's own
    // is only for a server that did not say; it is the answer this used to assume.
    const timezone = doseData?.timezone ?? zone;
    const todayKey = dateKeyInZone(now, timezone);

    /**
     * Chronological, earliest first.
     *
     * `medications/doses` is a history endpoint and returns newest first, so a day's list
     * arrived with 9:00 PM above 9:00 AM. Reading down a day's schedule only makes sense
     * forwards.
     */
    const all = [...(doseData?.doses ?? [])].sort((left, right) => {
      const leftAt = left.scheduledAt ? new Date(left.scheduledAt).getTime() : 0;
      const rightAt = right.scheduledAt ? new Date(right.scheduledAt).getTime() : 0;
      return leftAt - rightAt;
    });

    const doses = all.filter((dose) => belongsOnDashboard(dose, timezone, now));
    const todayDoses = all.filter(
      (dose) => dose.scheduledAt && dateKeyInZone(new Date(dose.scheduledAt), timezone) === todayKey,
    );

    // Care tasks carry a plain `dueDate` the reader typed, with no zone attached, so they
    // are matched against the reader's own calendar date rather than the care profile's.
    const readerToday = todayDateKey(now);
    const careTasks = (todos ?? []).filter(
      (todo) => todo.dueDate === readerToday && (todo.status === 'pending' || todo.status === 'in_progress'),
    );

    return {
      doses,
      todayDoses,
      careTasks,
      total: todayDoses.length + careTasks.length,
      completed: todayDoses.filter((dose) => Boolean(dose.takenAt)).length,
      outstanding: doses.length + careTasks.length,
      timezone,
      isLoading: dosesLoading || todosLoading,
    };
  }, [doseData, dosesLoading, now, today, todos, todosLoading, zone]);
}
