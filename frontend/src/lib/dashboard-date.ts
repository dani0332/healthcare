/**
 * How the dashboard writes a day and a time.
 *
 * Shared by the Appointments card and the Medications card so the two cannot drift. They
 * sit side by side on the same screen, and they used to disagree: appointments carried a
 * day and a time, medications carried a time alone. A 9:00 PM dose and a 9:00 AM dose then
 * read as mis-sorted whenever one of them belonged to a different day, because nothing on
 * the row said which day it was.
 */

function sameDay(first: Date, second: Date) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

/**
 * The day a row is filed under.
 *
 * "Today" and "Tomorrow" read faster than a date does, and those are the two that change
 * what someone does next. Everything else is written out in full, weekday through year, so
 * the same date is never "Thu, Nov 6" on one screen and "Thu, Nov 6, 2026" on another.
 */
export function formatDashboardDay(date: Date, now: Date = new Date()) {
  if (Number.isNaN(date.getTime())) return '';
  if (sameDay(date, now)) return 'Today';

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (sameDay(date, tomorrow)) return 'Tomorrow';

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Yesterday';

  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/** The clock time on a dashboard row: `3:00 PM`. */
export function formatDashboardTime(date: Date) {
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export { sameDay };
