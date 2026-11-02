import { BadRequestException } from '@nestjs/common';
import dayjs from 'dayjs';
import timezonePlugin from 'dayjs/plugin/timezone';
import utcPlugin from 'dayjs/plugin/utc';
import { resolveFrequency } from '../medication-schedule/medication-frequency.catalog';
import { parseZonedTimestamp } from './parse-zoned-timestamp';

dayjs.extend(utcPlugin);
dayjs.extend(timezonePlugin);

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
 * `zone` is the caller's own timezone (`users.timezone`, UTC fallback) — see
 * `parseZonedTimestamp`. It resolves any offsetless `startAt`/`endAt` and anchors the
 * "not before today" check below; an offset-bearing value ignores it.
 *
 * Returns the window to store, or `{ null, null }` for a medication with no schedule —
 * which is legal and is what every imported and legacy row looks like.
 */
export function resolveScheduleWindow(
  input: ScheduleWindowInput,
  current: ScheduleWindow,
  frequency: string | null,
  zone: string,
): ScheduleWindow {
  const startAt = input.startAt !== undefined ? parseZonedTimestamp(input.startAt, zone, 'startAt') : current.startAt;
  const endAt = input.endAt !== undefined ? parseZonedTimestamp(input.endAt, zone, 'endAt') : current.endAt;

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

  // Only when the start date is actually being set or moved.
  //
  // This used to fire whenever `startAt` was *present*, and an edit form resends every field
  // it loaded. So changing a medication's pharmacy, or its end date, re-validated the
  // original start date against today and failed — forcing the caregiver to move a start
  // date that was correct, and losing when the course really began. A medication started
  // three weeks ago is a fact about the past; it is not an invalid one.
  const startIsNew = current.startAt === null;
  const startMoved = current.startAt !== null && startAt.getTime() !== current.startAt.getTime();

  if (input.startAt !== undefined && (startIsNew || startMoved)) {
    // "Not in the past" is measured against the start of today in the caller's own zone —
    // the same zone `startAt` was resolved against above, whether or not they sent an offset.
    const startOfCallerToday = dayjs().tz(zone).startOf('day');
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
