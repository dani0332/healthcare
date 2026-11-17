import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { formatDashboardDay } from './dashboard-date';

dayjs.extend(customParseFormat);

/**
 * Dose timestamps are returned in the profile owner's timezone, including an
 * offset. The wall-clock portion is already the schedule users should see;
 * keep it stable instead of converting it to the viewer's browser timezone.
 */
export function formatMedicationTime(value: string | null | undefined) {
  if (!value) return 'Unknown time';

  const parsed = dayjs(value.slice(0, 19), 'YYYY-MM-DDTHH:mm:ss', true);
  return parsed.isValid() ? parsed.format('h:mm A') : value;
}

/**
 * The day a dose is scheduled for, written the way the dashboard writes every other day.
 *
 * Read off the same wall-clock portion `formatMedicationTime` uses, deliberately. Taking
 * the day from the viewer's own timezone instead would let a row read "Today / 9:00 PM"
 * when the dose belongs to yesterday evening in the care profile's timezone, which is the
 * one the time beside it is already showing.
 */
export function formatMedicationDay(value: string | null | undefined, now: Date = new Date()) {
  if (!value) return '';

  const parsed = dayjs(value.slice(0, 19), 'YYYY-MM-DDTHH:mm:ss', true);
  return parsed.isValid() ? formatDashboardDay(parsed.toDate(), now) : '';
}
