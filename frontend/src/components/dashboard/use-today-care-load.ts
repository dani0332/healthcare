'use client';

import { useMemo } from 'react';
import { useListProfileDosesQuery } from '@/store/api/medicationsApi';
import { useGetTodosQuery } from '@/store/api/todosApi';
import type { MedicationDose } from '@/types/medications';
import type { Todo } from '@/types/todos';

/** The browser's current date as `YYYY-MM-DD`. `toISOString` would give UTC's date, not this one. */
export function todayDateKey(now: Date = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export type TodayCareLoad = {
  /** Every dose scheduled for today, actioned or not. */
  doses: MedicationDose[];
  /** Today's open care tasks. */
  careTasks: Todo[];
  /** Doses plus tasks. The denominator in "n of m completed". */
  total: number;
  /** Doses taken, plus nothing from tasks — an open task is by definition not done. */
  completed: number;
  /** Still needing someone to do something. */
  outstanding: number;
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
 * unactioned rows — a dose, once taken, disappears from it. "0 of 4 completed" could never
 * have become "1 of 4 completed" on that data; the fourth row would simply have vanished and
 * the total dropped to 3.
 */
export function useTodayCareLoad(profileId: string | null, now: Date = new Date()): TodayCareLoad {
  const today = todayDateKey(now);

  // The server resolves the day in the care profile's own timezone. The bound sent here is
  // the reader's calendar date, which is what they mean by "today" when they look at a
  // dashboard; the two differ only for someone reading from another zone.
  const { data: doseData, isLoading: dosesLoading } = useListProfileDosesQuery(
    { profileId: profileId as string, start: today, end: today, limit: 50 },
    { skip: !profileId },
  );

  const { data: todos, isLoading: todosLoading } = useGetTodosQuery(profileId ? { profileId } : undefined, {
    skip: !profileId,
  });

  return useMemo(() => {
    /**
     * Chronological, earliest first.
     *
     * `medications/doses` is a history endpoint and returns newest first, so a day's list
     * arrived with 9:00 PM above 9:00 AM. Reading down a day's schedule only makes sense
     * forwards.
     */
    const doses = [...(doseData?.doses ?? [])].sort((left, right) => {
      const leftAt = left.scheduledAt ? new Date(left.scheduledAt).getTime() : 0;
      const rightAt = right.scheduledAt ? new Date(right.scheduledAt).getTime() : 0;
      return leftAt - rightAt;
    });
    const careTasks = (todos ?? []).filter(
      (todo) => todo.dueDate === today && (todo.status === 'pending' || todo.status === 'in_progress'),
    );

    // Skipped counts as actioned, not completed: somebody decided about it, so it is no
    // longer outstanding, but it was not taken either.
    const completed = doses.filter((dose) => Boolean(dose.takenAt)).length;
    const actioned = doses.filter((dose) => Boolean(dose.takenAt) || dose.skipped).length;

    return {
      doses,
      careTasks,
      total: doses.length + careTasks.length,
      completed,
      outstanding: doses.length - actioned + careTasks.length,
      isLoading: dosesLoading || todosLoading,
    };
  }, [doseData, dosesLoading, today, todos, todosLoading]);
}
