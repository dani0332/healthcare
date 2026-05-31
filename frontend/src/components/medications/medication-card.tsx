'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { formatDisplayDate } from '@/lib/date';
import {
  calculateDaysToRefill,
  formatMedicationSchedule,
  formatRefillStatus,
  getMedicationErrorMessage,
  getMedicationRefillTone,
  getRefillToneClasses,
} from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { useUpdateMedicationStatusMutation } from '@/store/api/medicationsApi';
import type { Medication } from '@/types/medications';

type Props = {
  medication: Medication;
};

export function MedicationCard({ medication }: Props) {
  const [updateStatus, statusState] = useUpdateMedicationStatusMutation();
  const refillTone = getMedicationRefillTone(calculateDaysToRefill(medication.refillDate));

  async function handleToggleStatus() {
    try {
      const updated = await updateStatus({
        medicationId: medication.id,
        data: {
          isActive: !medication.isActive,
        },
      }).unwrap();

      toast.success(updated.isActive ? 'Medication reactivated.' : 'Medication marked inactive.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update medication status.'));
    }
  }

  return (
    <article className="rounded-[1.5rem] border border-[#e8e0d8] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)] transition hover:-translate-y-px">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">{medication.name}</p>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                medication.isActive ? 'bg-[#ebf4ee] text-[#4a7a5c]' : 'bg-[#f1efe9] text-[#6e6256]'
              }`}
            >
              {medication.isActive ? 'Active' : 'Inactive'}
            </span>
            {medication.needsReview ? (
              <span className="rounded-full bg-[#fdf0e8] px-2.5 py-1 text-[11px] font-semibold text-[#8b4a24]">Needs review</span>
            ) : null}
          </div>
          <p className="mt-2 text-sm text-[#5c6d5f]">{formatMedicationSchedule(medication)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getRefillToneClasses(refillTone)}`}>
              {formatRefillStatus(medication.refillDate)}
            </span>
            {medication.refillsRemaining != null ? (
              <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                {medication.refillsRemaining} refill{medication.refillsRemaining === 1 ? '' : 's'} left
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleStatus}
          disabled={statusState.isLoading}
          className="rounded-full border border-[#e6ddd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3] disabled:opacity-60"
        >
          {statusState.isLoading ? 'Updating…' : medication.isActive ? 'Pause' : 'Reactivate'}
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Doctor</p>
          <p className="mt-2 text-sm font-medium text-[#1a2e22]">{medication.prescribingDoctor ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Pharmacy</p>
          <p className="mt-2 text-sm font-medium text-[#1a2e22]">{medication.pharmacy ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.2rem] bg-[#fbf8f4] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Updated</p>
          <p className="mt-2 text-sm font-medium text-[#1a2e22]">{formatDisplayDate(medication.updatedAt)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={medicationRoutes.detail(medication.id)}
          className="rounded-full bg-[#1a2e22] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Open medication
        </Link>
        <Link
          href={medicationRoutes.edit(medication.id)}
          className="rounded-full border border-[#e6ddd3] bg-white px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
        >
          Edit
        </Link>
      </div>
    </article>
  );
}
