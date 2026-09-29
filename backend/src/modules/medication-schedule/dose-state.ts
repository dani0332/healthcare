/**
 * The single definition of what a dose's state *is*.
 *
 * There is no `status` column. Every state falls out of three columns — `scheduled_at`,
 * `skipped`, and `taken_at` — and these functions are the only place that combination is
 * interpreted. Generation lives in this module while the read paths live in
 * `MedicationsModule`; without one exported definition the two drift on what "missed"
 * means, and they drift silently because both keep returning a boolean.
 *
 * | `scheduled_at` | `skipped` | `taken_at` | State |
 * | --- | --- | --- | --- |
 * | set | `false` | `NULL` | scheduled — pending, or *missed* once the time has passed |
 * | set | `false` | set | taken |
 * | set | `true` | `NULL` | skipped |
 * | `NULL` | `false` | set | ad-hoc taken — an extra dose, an `As needed` dose, or a legacy row |
 *
 * Anything else is rejected by CHECK constraints on the table.
 */

type DoseState = {
  scheduledAt: Date | null;
  skipped: boolean;
  takenAt: Date | null;
};

type ScheduleState = {
  isActive: boolean;
  endAt: Date | null;
};

/**
 * An ad-hoc dose has no slot: an extra dose, an `As needed` dose, or a pre-migration row.
 * It comes into existence already taken, so it can never be pending or missed.
 */
export function isAdhoc(dose: Pick<DoseState, 'scheduledAt'>) {
  return dose.scheduledAt === null;
}

/** Scheduled, still unactioned, and its time has passed. Derived on read — never stored. */
export function isMissed(dose: DoseState, now: Date = new Date()) {
  if (dose.scheduledAt === null) {
    return false;
  }

  return !dose.skipped && dose.takenAt === null && dose.scheduledAt.getTime() < now.getTime();
}

/** Scheduled, still unactioned, and its time has not yet come. */
export function isPending(dose: DoseState, now: Date = new Date()) {
  if (dose.scheduledAt === null) {
    return false;
  }

  return !dose.skipped && dose.takenAt === null && dose.scheduledAt.getTime() >= now.getTime();
}

/**
 * An **active** medication whose schedule has run out. Nothing deactivates automatically —
 * stopping a medication is a person's decision, not a side effect of a date passing — so
 * this exists to be surfaced, letting the caregiver extend or deactivate deliberately.
 *
 * False for an inactive medication: that one is discontinued, which is a different thing
 * and already visible.
 */
export function isScheduleEnded(medication: ScheduleState, now: Date = new Date()) {
  if (!medication.isActive || medication.endAt === null) {
    return false;
  }

  return medication.endAt.getTime() < now.getTime();
}
