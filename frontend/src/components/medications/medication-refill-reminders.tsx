'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { medicationRoutes } from '@/lib/routes';
import { calculateDaysToRefill, formatRefillStatus, getMedicationRefillTone, getRefillToneClasses } from '@/lib/medications';
import type { Medication } from '@/types/medications';

/** Inside this many days a refill is worth surfacing rather than leaving in the table. */
const REMIND_WITHIN_DAYS = 7;

type Reminder = {
  medication: Medication;
  /** Why it is on the list, which decides the order and the wording. */
  reason: 'no-refills' | 'overdue' | 'soon';
  days: number | null;
};

/**
 * Medications that need a refill arranged.
 *
 * The refill date and the count remaining were already recorded, and the table already had a
 * column for them — but a column is something you read if you happen to scan it. The
 * previous version of the app surfaced these, and without that a prescription runs out
 * because nobody scrolled.
 *
 * Only what needs doing: running out inside a week, already past the date, or no refills
 * left on the prescription. A medication with three refills and two months to go is not a
 * reminder, and listing it would make the ones that matter easy to miss.
 */
export function MedicationRefillReminders({ medications }: { medications: Medication[] }) {
  const reminders = useMemo<Reminder[]>(() => {
    const list: Reminder[] = [];

    for (const medication of medications) {
      if (!medication.isActive) continue;

      const days = calculateDaysToRefill(medication.refillDate);

      // No refills left is the most urgent: the date is irrelevant, because there is nothing
      // left to collect until the prescriber writes a new prescription.
      if (medication.refillsRemaining === 0) {
        list.push({ medication, reason: 'no-refills', days });
        continue;
      }

      if (days === null) continue;
      if (days < 0) list.push({ medication, reason: 'overdue', days });
      else if (days <= REMIND_WITHIN_DAYS) list.push({ medication, reason: 'soon', days });
    }

    const weight = (reminder: Reminder) =>
      reminder.reason === 'no-refills' ? 0 : reminder.reason === 'overdue' ? 1 : 2;

    return list.sort((a, b) => weight(a) - weight(b) || (a.days ?? 0) - (b.days ?? 0));
  }, [medications]);

  if (reminders.length === 0) return null;

  return (
    <section className="mt-8" aria-labelledby="refill-reminders-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="refill-reminders-heading" className="text-2xl font-semibold tracking-[-0.03em] text-[#1A2E22]">
          Refill reminders
        </h2>
        <span className="text-sm font-medium text-[#789087]">
          {reminders.length} {reminders.length === 1 ? 'medication needs' : 'medications need'} attention
        </span>
      </div>

      <ul className="mt-4 space-y-3">
        {reminders.map(({ medication, reason, days }) => {
          const tone = reason === 'no-refills' ? 'overdue' : getMedicationRefillTone(days);

          return (
            <li key={medication.id}>
              <Link
                href={medicationRoutes.detail(medication.id)}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE8E0] bg-white p-4 transition hover:border-[#8CBD99] hover:bg-[#FBFDFC] sm:p-5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1A2E22]">{medication.name}</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">
                    {reason === 'no-refills'
                      ? 'No refills remaining — contact your prescriber for a new prescription'
                      : formatRefillStatus(medication.refillDate)}
                    {medication.pharmacy ? ` · ${medication.pharmacy}` : ''}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getRefillToneClasses(tone)}`}>
                  {reason === 'no-refills'
                    ? 'No refills left'
                    : reason === 'overdue'
                      ? 'Past due'
                      : `${medication.refillsRemaining ?? 'Unknown'} remaining`}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
