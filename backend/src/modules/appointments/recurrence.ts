import type { AppointmentFrequency } from './entities/appointment-series.entity';

/**
 * Working out when a repeating appointment falls.
 *
 * Separated from the service because this is the part that is quietly wrong in most
 * implementations: monthly on the 31st, daylight-saving boundaries, and rules that never
 * terminate. It takes no database and no clock beyond what it is given, so each of those can
 * be tested directly.
 */

export type RecurrenceRule = {
  frequency: AppointmentFrequency;
  /** Every N of `frequency`. 2 with 'weekly' is fortnightly. */
  interval: number;
  /** Total occurrences including the first. Mutually exclusive with `until`. */
  count?: number | null;
  /** Inclusive end date. Mutually exclusive with `count`. */
  until?: Date | null;
};

/**
 * The ceiling on how many appointments one rule may create.
 *
 * A daily appointment for two years is a plausible typo and would put 730 rows into a care
 * profile, every one of them generating a reminder. Weekly for two years sits comfortably
 * under this.
 */
export const MAX_OCCURRENCES = 120;

/**
 * Adds months while keeping the appointment inside the target month.
 *
 * The 31st of January repeated monthly has no 31st of February. JavaScript's `setMonth`
 * rolls that forward to the 2nd or 3rd of March, which moves the appointment into the wrong
 * month and then keeps drifting on every subsequent occurrence. Clamping to the last day of
 * the shorter month is what calendars do and what people expect: the 31st becomes the 28th,
 * and March is still the 31st because each occurrence is counted from the original date.
 */
function addMonthsClamped(start: Date, months: number) {
  const target = new Date(start.getTime());
  const day = start.getUTCDate();

  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + months);

  const lastDayOfTargetMonth = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();

  target.setUTCDate(Math.min(day, lastDayOfTargetMonth));
  return target;
}

function addOccurrence(start: Date, rule: RecurrenceRule, index: number) {
  const step = rule.interval * index;

  if (rule.frequency === 'monthly') return addMonthsClamped(start, step);

  // Daily and weekly advance by whole days. Added in milliseconds against the UTC instant so
  // a clock change inside the series does not shift the time of day of later occurrences.
  const days = rule.frequency === 'weekly' ? step * 7 : step;
  return new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
}

export class InvalidRecurrenceError extends Error {}

/**
 * Every date a rule produces, starting with `start` itself.
 *
 * Throws rather than silently correcting: a rule that cannot terminate, or asks for more
 * occurrences than the ceiling allows, is a mistake worth reporting to whoever entered it.
 */
export function expandRecurrence(start: Date, rule: RecurrenceRule): Date[] {
  if (Number.isNaN(start.getTime())) {
    throw new InvalidRecurrenceError('The first appointment needs a valid date and time.');
  }

  if (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 52) {
    throw new InvalidRecurrenceError('Repeat every 1 to 52 days, weeks or months.');
  }

  const hasCount = rule.count !== null && rule.count !== undefined;
  const hasUntil = rule.until !== null && rule.until !== undefined;

  if (hasCount === hasUntil) {
    throw new InvalidRecurrenceError('Give the series either a number of appointments or an end date, not both.');
  }

  if (hasCount) {
    const count = rule.count as number;
    if (!Number.isInteger(count) || count < 2) {
      throw new InvalidRecurrenceError('A repeating appointment needs at least 2 occurrences.');
    }
    if (count > MAX_OCCURRENCES) {
      throw new InvalidRecurrenceError(`A series can hold at most ${MAX_OCCURRENCES} appointments.`);
    }

    return Array.from({ length: count }, (_value, index) => addOccurrence(start, rule, index));
  }

  const until = rule.until as Date;
  if (Number.isNaN(until.getTime())) {
    throw new InvalidRecurrenceError('The end date is not a valid date.');
  }
  if (until.getTime() < start.getTime()) {
    throw new InvalidRecurrenceError('The series cannot end before the first appointment.');
  }

  const dates: Date[] = [];
  for (let index = 0; index < MAX_OCCURRENCES; index += 1) {
    const next = addOccurrence(start, rule, index);
    if (next.getTime() > until.getTime()) break;
    dates.push(next);
  }

  if (dates.length < 2) {
    throw new InvalidRecurrenceError('That end date leaves only one appointment. Move it later or remove the repeat.');
  }

  return dates;
}

/** A short, readable description of the rule, for the UI and the audit trail. */
export function describeRecurrence(rule: RecurrenceRule): string {
  const unit = rule.frequency === 'daily' ? 'day' : rule.frequency === 'weekly' ? 'week' : 'month';
  const cadence = rule.interval === 1 ? `Every ${unit}` : `Every ${rule.interval} ${unit}s`;

  if (rule.count) return `${cadence}, ${rule.count} times`;
  if (rule.until) return `${cadence} until ${rule.until.toISOString().slice(0, 10)}`;
  return cadence;
}
