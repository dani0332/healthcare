import { BadRequestException } from '@nestjs/common';
import dayjs from 'dayjs';
import utcPlugin from 'dayjs/plugin/utc';
import { resolveFrequency } from '../medication-schedule/medication-frequency.catalog';

dayjs.extend(utcPlugin);

export type ScheduleWindow = {
  startAt: Date | null;
  endAt: Date | null;
};

type ScheduleWindowInput = {
  startAt?: string;
  endAt?: string;
};

/**
 * Validates and merges a schedule window.
 *
 * **Why this is not a DTO validator.** The rules are cross-field, and on update they run
 * against *merged* state — a `PATCH` may send only `endAt`, and whether that is legal
 * depends on the `startAt` already in the database. A DTO cannot see stored values, so
 * placing the rule there would make it correct on create and wrong on update. Field shape
 * (`@IsISO8601`) stays in the DTO; the relationships live here.
 *
 * Returns the window to store, or `{ null, null }` for a medication with no schedule —
 * which is legal and is what every imported and legacy row looks like.
 */
export function resolveScheduleWindow(
  input: ScheduleWindowInput,
  current: ScheduleWindow,
  frequency: string | null,
): ScheduleWindow {
  const startAt = input.startAt !== undefined ? parseInstant(input.startAt, 'startAt') : current.startAt;
  const endAt = input.endAt !== undefined ? parseInstant(input.endAt, 'endAt') : current.endAt;

  if (startAt === null && endAt === null) {
    return { startAt: null, endAt: null };
  }

  // Both or neither. A half-open window is not a schedule, and silently ignoring the one
  // that was sent would leave the caregiver looking for doses that never generate.
  if (startAt === null || endAt === null) {
    throw new BadRequestException('A schedule needs both a start and an end date.');
  }

  const catalogEntry = resolveFrequency(frequency);
  if (!catalogEntry) {
    throw new BadRequestException('Choose a frequency before setting a schedule.');
  }

  if (!catalogEntry.schedulable) {
    throw new BadRequestException(`"${catalogEntry.label}" medications are recorded as needed and cannot have a schedule.`);
  }

  if (input.startAt !== undefined) {
    // "Not in the past" is measured against the *caller's* local day, read from the offset
    // in their own payload. Measuring against UTC would reject a legitimate 9am start for
    // anyone far enough east, and accept a backdated one for anyone far enough west.
    const startOfCallerToday = dayjs().utcOffset(offsetMinutesOf(input.startAt)).startOf('day');
    if (dayjs(startAt).isBefore(startOfCallerToday)) {
      throw new BadRequestException('A schedule cannot start before today.');
    }
  }

  if (endAt.getTime() <= startAt.getTime()) {
    throw new BadRequestException('The schedule end must be after its start.');
  }

  const spanDays = (endAt.getTime() - startAt.getTime()) / 86_400_000;
  if (spanDays > catalogEntry.maxScheduleDays!) {
    throw new BadRequestException(
      `A "${catalogEntry.label}" schedule can run for at most ${catalogEntry.maxScheduleDays} days. Shorten the end date or extend it later.`,
    );
  }

  return { startAt, endAt };
}

function parseInstant(raw: string, field: string): Date {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${field} must be a valid ISO-8601 timestamp.`);
  }

  return parsed;
}

/**
 * The UTC offset the caller stated, in minutes. A bare date or a timestamp with no offset
 * would silently mean "UTC" — which is the assumption this whole change exists to remove —
 * so it is rejected rather than defaulted.
 */
function offsetMinutesOf(raw: string): number {
  if (/(Z|z)$/.test(raw)) {
    return 0;
  }

  const match = /([+-])(\d{2}):?(\d{2})$/.exec(raw);
  if (!match) {
    throw new BadRequestException('Send the schedule start with a timezone offset, for example 2026-08-21T00:00:00+05:00.');
  }

  const [, sign, hours, minutes] = match;
  const magnitude = Number(hours) * 60 + Number(minutes);
  return sign === '-' ? -magnitude : magnitude;
}
