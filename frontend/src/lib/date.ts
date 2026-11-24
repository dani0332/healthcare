/** A value that is exactly a calendar day: "2026-11-25", no time and no zone. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Read a date-only value as a day on the reader's own calendar.
 *
 * Nine columns in this app are a Postgres `date` -- a task's due date, a bill's due date, a
 * refill date, a date of birth -- and they arrive as "2026-11-25": a day, with no time and
 * no zone attached.
 *
 * `new Date("2026-11-25")` does not mean the 25th. The spec parses a date-only string as
 * *UTC* midnight, which is the evening of the 24th anywhere west of Greenwich. Rendering
 * that in the reader's locale then writes the day before the one that was entered, and
 * comparing it against local midnight puts "due today" in the past -- so a task due today
 * also drops out of a "next 7 days" filter. Both were visible on the dashboard; neither
 * reproduces in UTC or east of it, which is why this survived so long.
 *
 * Building the date from its parts keeps the day as written. Anything reading one of those
 * columns for display or comparison should come through here rather than `new Date`.
 */
export function parseCalendarDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  // Tolerate a trailing time, so a column that starts returning one still reads as its day.
  const [year, month, day] = value.split('T')[0].split('-').map(Number);
  if (!year || !month || !day) {
    return null;
  }

  const date = new Date(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDisplayDate(value: string | Date | null | undefined) {
  if (!value) {
    return 'Not available';
  }

  // A bare day is read on the reader's calendar; anything with a time is a real instant and
  // is read as one. Truncating a timestamp to its date would reintroduce the same off-by-one
  // from the other direction.
  const date =
    typeof value === 'string' ? (DATE_ONLY.test(value) ? parseCalendarDate(value) : new Date(value)) : value;
  if (!date || Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatDisplayDateTime(value: string | Date | null | undefined) {
  if (!value) {
    return 'Not available';
  }

  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
