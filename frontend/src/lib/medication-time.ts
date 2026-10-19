import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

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
