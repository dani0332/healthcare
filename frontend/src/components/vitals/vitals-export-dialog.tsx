'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { vitalTypeOptions } from '@/lib/vitals';
import type { VitalType } from '@/types/vitals';

/**
 * How far back vitals are retained, and how far an export may reach.
 *
 * Nothing is deleted by the application. This bounds what is shown and downloaded, and the
 * dialog states the window so people know what to expect rather than discovering it when a
 * file comes back short.
 */
export const VITALS_RETENTION_DAYS = 120;
export const VITALS_EXPORT_MAX_DAYS = VITALS_RETENTION_DAYS;

export type VitalsExportSelection = {
  from: string;
  to: string;
  /** Empty means every type. */
  types: VitalType[];
};

/** Local calendar date as `YYYY-MM-DD`. `toISOString` would give UTC's date, not this one. */
function dateKey(date: Date) {
  return date.toLocaleDateString('en-CA');
}

/**
 * Chooses what goes into a vitals export or printout.
 *
 * Both controls were asked for: a date range, and a choice of which vitals to include —
 * several at once, so somebody can take blood pressure and heart rate to an appointment
 * without the rest of the record coming along.
 *
 * The earliest selectable date is VITALS_EXPORT_MAX_DAYS ago and the picker enforces it, so
 * the limit is visible rather than being discovered when the file comes back short.
 */
export function VitalsExportDialog({
  open,
  onClose,
  onConfirm,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (selection: VitalsExportSelection, intent: 'download' | 'print') => void;
  busy?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => new Date(), []);
  const earliest = useMemo(() => {
    const date = new Date(today);
    date.setDate(date.getDate() - VITALS_EXPORT_MAX_DAYS);
    return date;
  }, [today]);

  // The whole retained window, not the last month. A printout for a doctor is the reason
  // this exists, and 30 days of it was both less than the record holds and less than the
  // page beside it promises.
  const [from, setFrom] = useState(() => dateKey(earliest));
  const [to, setTo] = useState(() => dateKey(today));
  const [types, setTypes] = useState<VitalType[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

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
  }, [onClose, open]);

  if (!open) return null;

  function toggleType(type: VitalType) {
    setTypes((current) => (current.includes(type) ? current.filter((value) => value !== type) : [...current, type]));
  }

  function submit(intent: 'download' | 'print') {
    if (!from || !to) {
      setError('Choose both a start and an end date.');
      return;
    }
    if (from > to) {
      setError('The start date must come before the end date.');
      return;
    }
    if (from < dateKey(earliest)) {
      setError(`Vitals are kept for ${VITALS_RETENTION_DAYS} days, so exports reach back that far.`);
      return;
    }

    setError(null);
    onConfirm({ from, to, types }, intent);
  }

  const fieldClass =
    'w-full rounded-lg border border-[#DDE7E1] bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15';
  const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#789087]';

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
        aria-labelledby="vitals-export-title"
        className="max-h-[95vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl outline-none sm:max-w-lg sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DDE7E1] px-5 py-4 sm:px-6">
          <div>
            <h2 id="vitals-export-title" className="text-xl font-semibold text-[#1A2E22]">
              Download vitals
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#789087]">Choose a period and which readings to include.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DDE7E1] text-xl leading-none text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
          >
            &times;
          </button>
        </div>

        <div className="space-y-5 px-5 py-5 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="vitals-export-from">
                From
              </label>
              <input
                id="vitals-export-from"
                type="date"
                value={from}
                min={dateKey(earliest)}
                max={to || dateKey(today)}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setError(null);
                }}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="vitals-export-to">
                To
              </label>
              <input
                id="vitals-export-to"
                type="date"
                value={to}
                min={from || dateKey(earliest)}
                max={dateKey(today)}
                onChange={(event) => {
                  setTo(event.target.value);
                  setError(null);
                }}
                className={fieldClass}
              />
            </div>
          </div>

          <p className="rounded-lg border border-[#E8B86D]/60 bg-[#FEF7E8] px-3 py-2.5 text-xs leading-5 text-[#7a5312]">
            <span className="font-semibold">Vitals are kept for {VITALS_RETENTION_DAYS} days.</span> Downloads cover up
            to that period. If you need a longer record, download it before readings pass {VITALS_RETENTION_DAYS} days.
          </p>

          <div>
            <span className={labelClass}>Which vitals</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTypes([])}
                aria-pressed={types.length === 0}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  types.length === 0
                    ? 'border-[#108135] bg-[#108135] text-white'
                    : 'border-[#DDE7E1] bg-white text-[#43584B] hover:border-[#8CBD99]'
                }`}
              >
                All vitals
              </button>
              {vitalTypeOptions.map((option) => {
                const selected = types.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggleType(option.value)}
                    aria-pressed={selected}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'border-[#108135] bg-[#EBF4EE] text-[#2D6A4F]'
                        : 'border-[#DDE7E1] bg-white text-[#43584B] hover:border-[#8CBD99]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#789087]">
              {types.length === 0
                ? 'Every recorded vital will be included.'
                : `Only ${types.length} selected ${types.length === 1 ? 'type' : 'types'} will be included.`}
            </p>
          </div>

          {error ? (
            <p role="alert" className="rounded-lg border border-[#E4B4AD] bg-[#FDF4F2] px-3 py-2 text-sm text-[#9B4336]">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 border-t border-[#DDE7E1] pt-4">
            <button
              type="button"
              onClick={() => submit('download')}
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Preparing...' : 'Download spreadsheet'}
            </button>
            <button
              type="button"
              onClick={() => submit('print')}
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DDE7E1] px-5 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F1F8F3] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
