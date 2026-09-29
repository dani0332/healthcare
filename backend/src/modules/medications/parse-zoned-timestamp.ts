import { BadRequestException } from '@nestjs/common';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import timezonePlugin from 'dayjs/plugin/timezone';
import utcPlugin from 'dayjs/plugin/utc';

// `timezone` depends on `utc`; `customParseFormat` makes `dayjs.tz(str, fmt, zone)` strict.
dayjs.extend(utcPlugin);
dayjs.extend(timezonePlugin);
dayjs.extend(customParseFormat);

// A trailing `Z` or a `±HH:mm` / `±HHmm` offset means the caller already pinned the instant.
const HAS_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/i;

const ZONED_FORMATS = [
  'YYYY-MM-DDTHH:mm:ss',
  'YYYY-MM-DDTHH:mm',
  'YYYY-MM-DD',
];

/**
 * Resolve a caller-supplied timestamp to an absolute `Date`.
 *
 * - Offset-bearing (`...+05:00`, `...Z`) → used as-is; `zone` is ignored.
 * - Bare wall-clock (`2026-08-28T23:59:59`, `2026-08-28`) → interpreted in `zone`
 *   (the owner's `users.timezone`, or `UTC` when unset). A date-only value is the
 *   start of that day in `zone`.
 */
export function parseZonedTimestamp(value: string, zone: string, field: string): Date {
  if (HAS_OFFSET.test(value)) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`${field} is not a valid timestamp.`);
    }
    return parsed;
  }

  for (const format of ZONED_FORMATS) {
    const parsed = dayjs.tz(value, format, zone);
    if (parsed.isValid() && parsed.format(format) === value) {
      return parsed.toDate();
    }
  }

  throw new BadRequestException(
    `${field} must be an ISO-8601 timestamp, e.g. 2026-08-28T23:59:59 or 2026-08-28T23:59:59+05:00.`,
  );
}
