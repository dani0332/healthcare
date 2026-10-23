'use client';

import { useEffect, useState } from 'react';
import type { MedicationDoseInput } from '@/types/medications';

type Props = {
  open: boolean;
  medicationId: string;
  doseId?: string | null;
  isPending?: boolean;
  confirmExtraDose?: boolean;
  onCancel: () => void;
  onConfirm: (data: MedicationDoseInput) => void;
};

function toLocalDateTimeInput(value?: string | null) {
  const date = value ? new Date(value) : new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function RecordDoseDialog({
  open,
  medicationId,
  doseId,
  isPending = false,
  confirmExtraDose = false,
  onCancel,
  onConfirm,
}: Props) {
  const [dateTimeValue, setDateTimeValue] = useState(toLocalDateTimeInput());
  const [doseNote, setDoseNote] = useState('');
  const [isSkipped, setIsSkipped] = useState(false);
  const [skipReason, setSkipReason] = useState('');

  useEffect(() => {
    if (!open) return;
    setDateTimeValue(toLocalDateTimeInput());
    setDoseNote('');
    setIsSkipped(false);
    setSkipReason('');
  }, [open]);

  if (!open) return null;

  function submit() {
    if (isSkipped) {
      onConfirm({
        ...(doseId ? { medicationDoseId: doseId } : {}),
        skipped: true,
        skipReason: skipReason.trim() || undefined,
      });
      return;
    }

    onConfirm({
      ...(doseId ? { medicationDoseId: doseId } : { isAdhoc: true }),
      takenAt: new Date(dateTimeValue).toISOString(),
      notes: doseNote.trim() || undefined,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a2e22]/45 px-4 py-8 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#DCE8E0] bg-white p-6 shadow-[0_24px_60px_rgba(26,46,34,0.2)]">
        <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1A2E22]">Record dose</h3>
        <p className="mt-2 text-sm text-[#5c6d5f]">Confirm the time this dose was taken.</p>

        <label className="mt-4 block text-sm font-medium text-[#2d4a38]" htmlFor={`dose-${medicationId}`}>
          Time taken
        </label>
        <input
          id={`dose-${medicationId}`}
          type="datetime-local"
          value={dateTimeValue}
          onChange={(event) => setDateTimeValue(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#9FC8AA] bg-white px-3 py-2.5 text-sm text-[#1A2E22] shadow-sm outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2 disabled:cursor-not-allowed disabled:border-[#DDE7E1] disabled:bg-[#F7FBF8] disabled:text-[#9AA79E] disabled:opacity-70"
          disabled={isSkipped || isPending}
        />

        <label className="mt-4 block text-sm font-medium text-[#2d4a38]" htmlFor={`dose-note-${medicationId}`}>
          Note
        </label>
        <textarea
          id={`dose-note-${medicationId}`}
          value={doseNote}
          onChange={(event) => setDoseNote(event.target.value)}
          disabled={isSkipped || isPending}
          rows={3}
          placeholder="Add a note about this dose"
          className="mt-1 w-full resize-none rounded-lg border border-[#9FC8AA] bg-white px-3 py-2.5 text-sm text-[#1A2E22] shadow-sm outline-none placeholder:text-[#8A9A8D] focus:border-[#3B6B4E] focus:ring-2 disabled:cursor-not-allowed disabled:border-[#DDE7E1] disabled:bg-[#F7FBF8] disabled:text-[#9AA79E] disabled:placeholder:text-[#9AA79E] disabled:opacity-70"
        />

        <label className="mt-4 flex items-center gap-2 text-sm font-medium text-[#2d4a38]">
          <input
            type="checkbox"
            checked={isSkipped}
            onChange={(event) => setIsSkipped(event.target.checked)}
            disabled={isPending}
            className="h-4 w-4 accent-[#3B6B4E]"
          />
          Skipped
        </label>

        {isSkipped ? (
          <div className="mt-3">
            <label className="block text-sm font-medium text-[#2d4a38]" htmlFor={`skip-reason-${medicationId}`}>
              Skip note
            </label>
            <textarea
              id={`skip-reason-${medicationId}`}
              value={skipReason}
              onChange={(event) => setSkipReason(event.target.value)}
              disabled={isPending}
              rows={3}
              placeholder="e.g. Forgot to take the medicine"
              className="mt-1 w-full resize-none rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2 disabled:cursor-not-allowed disabled:opacity-70"
            />
          </div>
        ) : null}

        {confirmExtraDose ? (
          <p className="mt-4 rounded-xl border border-[#F2A97E]/35 bg-[#fdf0e8] px-4 py-3 text-sm text-[#8b4a24]">
            A dose is already logged today. Recording another one will add an additional dose entry.
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-lg border border-[#DCE8E0] px-4 py-2 text-sm font-semibold text-[#5C6D5F] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={isPending}
            className="rounded-lg bg-[#16803B] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Saving…' : confirmExtraDose ? 'Record another dose' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
