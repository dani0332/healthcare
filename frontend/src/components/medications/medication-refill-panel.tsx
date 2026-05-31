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
  'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';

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
    const nextRefillsRemaining =
      refillsRemaining.trim().length > 0 ? Number.parseInt(refillsRemaining.trim(), 10) : null;

    if (
      nextRefillsRemaining != null &&
      (Number.isNaN(nextRefillsRemaining) || nextRefillsRemaining < 0 || nextRefillsRemaining > 99)
    ) {
      toast.error('Refills remaining must be between 0 and 99.');
      return;
    }

    try {
      await updateMedication({
        medicationId: medication.id,
        data: {
          refillDate: refillDate.trim() || undefined,
          refillsRemaining: nextRefillsRemaining,
        },
      }).unwrap();

      toast.success('Refill details updated.');
      setOpen(false);
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update refill details.'));
    }
  }

  return (
    <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Refill tracker</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">
          {formatRefillStatus(medication.refillDate)}
        </p>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getRefillToneClasses(refillTone)}`}>
          {medication.refillDate ? formatDisplayDate(`${medication.refillDate}T00:00:00`) : 'Not scheduled'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Refills remaining</p>
          <p className="mt-2 text-xl font-semibold text-[#1a2e22]">
            {medication.refillsRemaining != null ? medication.refillsRemaining : 'Unknown'}
          </p>
        </div>
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Current status</p>
          <p className="mt-2 text-xl font-semibold text-[#1a2e22]">{medication.isActive ? 'Medication is active' : 'Medication is inactive'}</p>
        </div>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
        >
          {open ? 'Hide refill editor' : 'Update refill details'}
        </button>
      </div>

      {open ? (
        <div className="mt-4 rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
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
              className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60"
            >
              {updateState.isLoading ? 'Saving…' : 'Save refill update'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
