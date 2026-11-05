/** Today as `YYYY-MM-DD` in the reader's own zone, for a date input's `max`. */
export function todayForDateInput() {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * A date of birth that could belong to a living person, or the reason it could not.
 *
 * Mirrors the server's rule so the two cannot disagree: no future dates, nothing before
 * 1900, and no impossible day such as 31 February — which `new Date` would otherwise roll
 * forward into March rather than reject.
 *
 * `max` on a date input constrains the picker but does not stop a date being typed, which
 * is how a 2027 birth date reached the save button. Checking here as well as on the server
 * means the field itself can say what is wrong, without a round trip that comes back as a
 * message about the form rather than about the date.
 */
export function validateDateOfBirth(value: string): string | null {
  if (!value) return null;
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return 'Enter a date of birth as YYYY-MM-DD.';

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'That is not a real date.';
  if (parsed.toISOString().slice(0, 10) !== value) return 'That is not a real date.';

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (parsed.getTime() > todayUtc) return 'Date of birth cannot be in the future.';
  if (parsed.getUTCFullYear() < 1900) return 'Enter a date of birth from 1900 onwards.';

  return null;
}
