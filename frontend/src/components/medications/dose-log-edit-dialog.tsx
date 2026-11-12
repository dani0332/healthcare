'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useEditDoseLogMutation } from '@/store/api/medicationsApi';
import type { MedicationDose, MedicationDoseLogEditInput } from '@/types/medications';

type Props = {
  dose: MedicationDose;
  /** The zone the log is written in — the care profile owner's, not the reader's. */
  timezone: string;
  onClose: () => void;
};

type Status = MedicationDoseLogEditInput['status'];

const STATUSES: Array<{ value: Status; label: string; help: string }> = [
  { value: 'taken', label: 'Taken', help: 'The dose was given.' },
  { value: 'missed', label: 'Missed', help: 'The dose was not given and nobody decided to withhold it.' },
  { value: 'skipped', label: 'Skipped', help: 'The dose was deliberately not given.' },
];

/**
 * The wall-clock reading of an instant in a named zone, as `<input type="datetime-local">`
 * wants it: `YYYY-MM-DDTHH:mm`, no offset.
 *
 * `toISOString().slice(0, 16)` is the obvious thing to write here and is wrong — it reads
 * the instant in UTC, so an evening dose in New York comes back as the next morning. The
 * parts have to come from a formatter that has been told which zone to use.
 */
function localInputValue(instant: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(instant);
    const find = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
    // `hour12: false` renders midnight as 24 in some engines.
    const hour = find('hour') === '24' ? '00' : find('hour');
    return `${find('year')}-${find('month')}-${find('day')}T${hour}:${find('minute')}`;
  } catch {
    return '';
  }
}

/** The zone's offset at a given instant, as `+05:00`, so a wall-clock reading can be anchored. */
function offsetAt(instant: Date, timeZone: string) {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(instant)
      .find((part) => part.type === 'timeZoneName')?.value;
    const match = name?.match(/GMT([+-]\d{2}:\d{2})/);
    return match ? match[1] : '+00:00';
  } catch {
    return '+00:00';
  }
}

/**
 * Correcting one entry in the dose log.
 *
 * The fix list asks for a log that can be changed after the fact — "for example from
 * 'Missed' to 'Taken'" — and for the change to touch the log only. That second half is why
 * this writes through `PATCH .../doses/:doseId` rather than the record-dose endpoint the
 * dashboard uses: the record endpoint claims an unactioned slot and refuses anything else,
 * which is right for the dashboard and useless for a correction.
 */
export function DoseLogEditDialog({ dose, timezone, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [editDoseLog, { isLoading }] = useEditDoseLogMutation();

  const current: Status = dose.takenAt ? 'taken' : dose.skipped ? 'skipped' : 'missed';
  const [status, setStatus] = useState<Status>(current);
  const [takenAt, setTakenAt] = useState(() =>
    localInputValue(dose.takenAt ? new Date(dose.takenAt) : new Date(dose.scheduledAt ?? Date.now()), timezone),
  );
  const [notes, setNotes] = useState(dose.notes ?? '');
  const [skipReason, setSkipReason] = useState(dose.skipReason ?? '');

  // An ad-hoc dose has no scheduled slot, so there is nothing for it to have missed.
  const canBeMissed = dose.scheduledAt !== null;
  const options = useMemo(() => (canBeMissed ? STATUSES : STATUSES.filter((item) => item.value === 'taken')), [canBeMissed]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  async function save() {
    try {
      const payload: MedicationDoseLogEditInput = { status, notes: notes.trim() || undefined };
      if (status === 'taken' && takenAt) {
        // The input gives a wall-clock reading with no zone. Anchoring it to the profile's
        // offset is what stops "9:05 pm" being stored as 9:05 pm wherever the reader is.
        const provisional = new Date(`${takenAt}:00Z`);
        payload.takenAt = `${takenAt}:00${offsetAt(provisional, timezone)}`;
      }
      if (status === 'skipped') {
        payload.skipReason = skipReason.trim() || undefined;
      }

      await editDoseLog({ medicationId: dose.medicationId, doseId: dose.id, data: payload }).unwrap();
      toast.success('Log entry updated.');
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update this log entry.'));
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#13251D]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dose-log-edit-title"
        className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl outline-none sm:rounded-3xl sm:p-6"
      >
        <h2 id="dose-log-edit-title" className="text-xl font-semibold text-[#1A2E22]">
          Edit log entry
        </h2>
        <p className="mt-1 text-sm text-[#6C8175]">
          {dose.medicationName ?? 'This medication'}
          {dose.scheduledAt ? `, scheduled for ${new Date(dose.scheduledAt).toLocaleString(undefined, {
            timeZone: timezone,
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}` : ', recorded without a scheduled time'}
          .
        </p>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-[#1A2E22]">Status</legend>
          <div className="mt-2 space-y-2">
            {options.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${
                  status === option.value ? 'border-[#108135] bg-[#F6FBF8]' : 'border-[#E1EAE4] bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="dose-log-status"
                  value={option.value}
                  checked={status === option.value}
                  onChange={() => setStatus(option.value)}
                  className="mt-0.5 h-4 w-4 accent-[#108135]"
                />
                <span>
                  <span className="block font-semibold text-[#1A2E22]">{option.label}</span>
                  <span className="block text-xs text-[#789087]">{option.help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {status === 'taken' ? (
          <label className="mt-4 block text-sm font-semibold text-[#1A2E22]">
            Time taken
            <input
              type="datetime-local"
              value={takenAt}
              onChange={(event) => setTakenAt(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DCE4DE] px-3 py-2 text-sm font-normal"
            />
            <span className="mt-1 block text-xs font-normal text-[#789087]">
              In the care profile&apos;s time zone ({timezone}).
            </span>
          </label>
        ) : null}

        {status === 'skipped' ? (
          <label className="mt-4 block text-sm font-semibold text-[#1A2E22]">
            Why it was skipped
            <input
              type="text"
              value={skipReason}
              onChange={(event) => setSkipReason(event.target.value)}
              maxLength={500}
              placeholder="Doctor said to hold it"
              className="mt-1 w-full rounded-lg border border-[#DCE4DE] px-3 py-2 text-sm font-normal"
            />
          </label>
        ) : null}

        <label className="mt-4 block text-sm font-semibold text-[#1A2E22]">
          Note
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Anything worth remembering about this dose"
            className="mt-1 w-full rounded-lg border border-[#DCE4DE] px-3 py-2 text-sm font-normal"
          />
        </label>

        <p className="mt-4 text-xs text-[#789087]">
          Changing this updates the log only. It does not put the dose back on the dashboard.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DCE4DE] px-4 py-2 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F5F8F6]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={isLoading}
            className="rounded-lg bg-[#16803B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] disabled:opacity-60"
          >
            {isLoading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
