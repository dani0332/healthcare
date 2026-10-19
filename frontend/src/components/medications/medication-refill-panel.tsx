'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { formatDisplayDate } from '@/lib/date';
import {
  calculateDaysToRefill,
  formatRefillStatus,
  getMedicationErrorMessage,
  getMedicationRefillTone,
  getRefillToneClasses,
} from '@/lib/medications';
import { useUpdateMedicationMutation } from '@/store/api/medicationsApi';
import type { Medication } from '@/types/medications';

type Props = {
  medication: Medication;
};

const inputClass =
  'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2';

export function MedicationRefillPanel({ medication }: Props) {
  const [updateMedication, updateState] = useUpdateMedicationMutation();
  const [open, setOpen] = useState(false);
  const [refillDate, setRefillDate] = useState(medication.refillDate ?? '');
  const [refillsRemaining, setRefillsRemaining] = useState(
    medication.refillsRemaining != null ? String(medication.refillsRemaining) : '',
  );

  const daysToRefill = calculateDaysToRefill(medication.refillDate);
  const refillTone = getMedicationRefillTone(daysToRefill);

  async function handleSave() {
    const currentRefillsRemaining =
      refillsRemaining.trim().length > 0 ? Number.parseInt(refillsRemaining.trim(), 10) : null;

    if (
      currentRefillsRemaining != null &&
      (Number.isNaN(currentRefillsRemaining) || currentRefillsRemaining < 0 || currentRefillsRemaining > 99)
    ) {
      toast.error('Refills remaining must be between 0 and 99.');
      return;
    }

    const nextRefillsRemaining =
      currentRefillsRemaining == null ? null : currentRefillsRemaining > 0 ? Math.max(0, currentRefillsRemaining - 1) : 0;

    try {
      await updateMedication({
        medicationId: medication.id,
        data: {
          refillDate: refillDate.trim() || undefined,
          refillsRemaining: nextRefillsRemaining,
        },
      }).unwrap();

      toast.success(
        nextRefillsRemaining === 0
          ? 'Marked as refilled. No refills remaining - contact your prescriber for a new prescription.'
          : `Marked as refilled. ${nextRefillsRemaining ?? 'Unknown'} refills remaining.`,
      );
      setRefillsRemaining(nextRefillsRemaining != null ? String(nextRefillsRemaining) : '');
      setOpen(false);
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update refill details.'));
    }
  }

  return (
    <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
      <p className="text-sm font-semibold text-[#1A2E22]">Refill Status</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="text-2xl font-semibold tracking-[-0.03em] text-[#1A2E22]">
          {formatRefillStatus(medication.refillDate)}
        </p>
        <span className={`rounded-md px-3 py-1 text-xs font-semibold ${getRefillToneClasses(refillTone)}`}>
          {medication.refillDate ? formatDisplayDate(`${medication.refillDate}T00:00:00`) : 'Not scheduled'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-4">
          <p className="text-xs font-medium text-[#16803B]">Refills remaining</p>
          <p className="mt-2 text-lg font-semibold text-[#1A2E22]">
            {medication.refillsRemaining != null ? medication.refillsRemaining : 'Unknown'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-4">
          <p className="text-xs font-medium text-[#16803B]">Current status</p>
          <p className="mt-2 text-lg font-semibold text-[#1A2E22]">
            {medication.refillsRemaining === 0 ? 'Contact prescriber' : medication.isActive ? 'Medication is active' : 'Medication is inactive'}
          </p>
        </div>
      </div>

      {medication.refillsRemaining === 0 ? (
        <p className="mt-3 text-sm text-[#A32D2D]">Contact your prescriber for a new prescription before refilling.</p>
      ) : null}

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-lg border border-[#9FC8AA] bg-white px-4 py-2 text-sm font-semibold text-[#16803B] transition hover:bg-[#F3F8F4]"
        >
          {open ? 'Hide refill editor' : 'Mark as refilled'}
        </button>
      </div>

      {open ? (
        <div className="mt-4 rounded-xl border border-[#DCE8E0] bg-[#F7FBF8] p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="refill-date">
                Refill date
              </label>
              <input
                id="refill-date"
                type="date"
                value={refillDate}
                onChange={(event) => setRefillDate(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="refills-remaining">
                Refills remaining
              </label>
              <input
                id="refills-remaining"
                type="number"
                min={0}
                max={99}
                step={1}
                value={refillsRemaining}
                onChange={(event) => setRefillsRemaining(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={updateState.isLoading}
              className="rounded-lg bg-[#16803B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] disabled:opacity-60"
            >
              {updateState.isLoading ? 'Saving…' : 'Save refill update'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
