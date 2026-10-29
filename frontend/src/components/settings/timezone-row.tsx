'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useUpdateMeMutation } from '@/store/api/usersApi';

/**
 * The timezone the account schedules against.
 *
 * It was displayed read-only, so an account that never set one showed "Not provided" with no
 * way to provide it — and until it is set the backend falls back to UTC, which quietly shifts
 * every medication reminder for anyone not on it.
 *
 * Changing it regenerates future medication doses at the new wall-clock times, so the control
 * says so before saving rather than after.
 */

/** Every zone the browser knows, falling back to a small list on older engines. */
function supportedTimezones(): string[] {
  const withValues = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };

  try {
    const zones = withValues.supportedValuesOf?.('timeZone');
    if (zones?.length) return zones;
  } catch {
    // Falls through to the short list below.
  }

  return [
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Anchorage',
    'Pacific/Honolulu',
    'Europe/London',
    'Europe/Dublin',
    'Europe/Paris',
    'Asia/Karachi',
    'Asia/Kolkata',
    'Australia/Sydney',
    'UTC',
  ];
}

function offsetLabel(zone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(
      new Date(),
    );
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
  } catch {
    return '';
  }
}

export function TimezoneRow({ currentTimezone }: { currentTimezone: string | null | undefined }) {
  const [updateMe, { isLoading }] = useUpdateMeMutation();
  const [editing, setEditing] = useState(false);

  const detected = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  }, []);

  const zones = useMemo(() => supportedTimezones(), []);
  const [value, setValue] = useState(currentTimezone || detected || 'UTC');

  async function save() {
    try {
      await updateMe({ timezone: value }).unwrap();
      toast.success('Time zone updated. Future medication times now follow it.');
      setEditing(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update your time zone.'));
    }
  }

  const showDetectedHint = Boolean(detected) && detected !== (currentTimezone || '');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
      <span className="flex items-center gap-3 text-[#43584B]">
        <span className="text-[#108135]">◎</span>
        Time Zone
      </span>

      {editing ? (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <label className="sr-only" htmlFor="account-timezone">
            Time zone
          </label>
          <select
            id="account-timezone"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="max-w-[16rem] rounded-lg border border-[#DDE7E1] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#8DC6A1]"
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replace(/_/g, ' ')} {offsetLabel(zone) ? `(${offsetLabel(zone)})` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-lg border border-[#DDE7E1] px-3 py-2 text-xs font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={isLoading || !value}
            className="rounded-lg bg-[#108135] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Saving...' : 'Save'}
          </button>
        </div>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
          <span className="min-w-0 text-right font-medium text-[#263A30]">
            {currentTimezone ? (
              <>
                {currentTimezone.replace(/_/g, ' ')}
                {offsetLabel(currentTimezone) ? (
                  <span className="ml-1 text-xs font-normal text-[#789087]">({offsetLabel(currentTimezone)})</span>
                ) : null}
              </>
            ) : (
              <span className="text-[#789087]">
                Not set — reminders use UTC
                {showDetectedHint ? `, your device says ${detected.replace(/_/g, ' ')}` : ''}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-lg border border-[#108135] px-3 py-1.5 text-xs font-semibold text-[#108135] transition hover:bg-[#F3F8F4]"
          >
            {currentTimezone ? 'Change' : 'Set'}
          </button>
        </div>
      )}
    </div>
  );
}
