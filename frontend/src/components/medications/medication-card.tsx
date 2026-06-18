'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import {
  calculateDaysToRefill,
  formatMedicationSchedule,
  formatRefillStatus,
  getMedicationErrorMessage,
  getMedicationRefillTone,
  getRefillToneClasses,
} from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { useDeleteMedicationMutation, useUpdateMedicationStatusMutation } from '@/store/api/medicationsApi';
import type { Medication } from '@/types/medications';

type Props = {
  medication: Medication;
  zipCode?: string | null;
};

function toTitleCase(value: string) {
  return value.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

function buildGoodRxUrl(medicationName: string, zipCode: string) {
  const slug = medicationName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

  return `https://www.goodrx.com/${slug}?location=${encodeURIComponent(zipCode)}`;
}

function refillUrgency(daysToRefill: number | null) {
  if (daysToRefill == null || daysToRefill > 14) return null;
  if (daysToRefill >= 8) return { barClass: 'bg-[#7BAE8A]', label: `Refill in ${daysToRefill} days` };
  if (daysToRefill >= 4) return { barClass: 'bg-[#F2A97E]', label: `Refill soon - ${daysToRefill} days left` };
  if (daysToRefill >= 1) return { barClass: 'bg-red-400', label: `Refill urgent - ${daysToRefill} days left` };
  return { barClass: 'bg-red-500', label: 'Refill overdue' };
}

export function MedicationCard({ medication, zipCode }: Props) {
  const [updateStatus, statusState] = useUpdateMedicationStatusMutation();
  const [deleteMedication, deleteState] = useDeleteMedicationMutation();
  const daysToRefill = calculateDaysToRefill(medication.refillDate);
  const refillTone = getMedicationRefillTone(daysToRefill);
  const urgency = refillUrgency(daysToRefill);
  const refillState =
    medication.refillsRemaining == null
      ? null
      : medication.refillsRemaining === 0
        ? 'none'
        : medication.refillsRemaining === 1
          ? 'low'
          : 'ok';

  async function handleToggleStatus() {
    try {
      const updated = await updateStatus({
        medicationId: medication.id,
        data: { isActive: !medication.isActive },
      }).unwrap();

      toast.success(updated.isActive ? 'Medication reactivated.' : 'Medication marked inactive.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update medication status.'));
    }
  }

  async function handleDeleteMedication() {
    if (!window.confirm(`Delete ${medication.name}? This action cannot be undone.`)) return;

    try {
      await deleteMedication(medication.id).unwrap();
      toast.success('Medication deleted.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not delete medication.'));
    }
  }

  return (
    <article className={`group relative rounded-2xl border border-[#e8e0d8] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)] transition hover:-translate-y-px ${medication.isActive ? '' : 'opacity-80'}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={medicationRoutes.detail(medication.id)} className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22] underline-offset-2 hover:underline">
              {toTitleCase(medication.name)}
            </Link>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${medication.isActive ? 'bg-[#ebf4ee] text-[#4a7a5c]' : 'bg-[#f1efe9] text-[#6e6256]'}`}>
              {medication.isActive ? 'Active' : 'Inactive'}
            </span>
            {medication.needsReview ? (
              <span className="rounded-full bg-[#fdf0e8] px-2.5 py-1 text-[11px] font-semibold text-[#8b4a24]">Needs review</span>
            ) : null}
          </div>

          <div className="mt-2 space-y-0.5">
            {medication.dosage?.trim() ? (
              <p className="text-sm text-[#5c6d5f]">
                <span className="font-medium text-[#1A2E22]">Dose:</span> {medication.dosage}
              </p>
            ) : null}
            {medication.frequency?.trim() ? (
              <p className="text-sm text-[#5c6d5f]">
                <span className="font-medium text-[#1A2E22]">Frequency:</span> {medication.frequency}
              </p>
            ) : null}
            {!medication.dosage?.trim() && !medication.frequency?.trim() ? (
              <p className="text-sm text-[#5c6d5f]">{formatMedicationSchedule(medication)}</p>
            ) : null}
          </div>

          {medication.prescribingDoctor?.trim() ? (
            <p className="mt-2 text-sm text-[#5C6D5F]">
              <span className="font-medium text-[#1A2E22]">Prescriber:</span> {medication.prescribingDoctor}
            </p>
          ) : null}
          {medication.pharmacy?.trim() ? (
            <p className="mt-1 text-sm text-[#5C6D5F]">
              <span className="font-medium text-[#1A2E22]">Pharmacy:</span> {medication.pharmacy}
            </p>
          ) : null}

          {refillState ? (
            <div className="mt-3 border-t border-[#F0EAE4] pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#5C6D5F]">Refills remaining</span>
                {refillState === 'ok' ? (
                  <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#3B6B4E]">
                    {medication.refillsRemaining} refills left
                  </span>
                ) : refillState === 'low' ? (
                  <span className="rounded-full bg-[#FDF3EC] px-2 py-0.5 text-xs font-medium text-[#B06A2A]">
                    1 refill left - contact prescriber soon
                  </span>
                ) : (
                  <span className="rounded-full bg-[#FCEBEB] px-2 py-0.5 text-xs font-medium text-[#A32D2D]">
                    No refills remaining
                  </span>
                )}
              </div>
              {refillState === 'none' ? (
                <p className="mt-1 text-xs text-[#A32D2D]">Contact your prescriber for a new prescription</p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getRefillToneClasses(refillTone)}`}>
              {formatRefillStatus(medication.refillDate)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {zipCode ? (
            <a
              href={buildGoodRxUrl(medication.name, zipCode)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#e6ddd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#5c6d5f] transition hover:border-[#7BAE8A] hover:text-[#1A2E22]"
            >
              Check local prices
            </a>
          ) : null}
          <button
            type="button"
            onClick={handleToggleStatus}
            disabled={statusState.isLoading}
            className="rounded-full border border-[#7BAE8A]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition hover:bg-[#EBF4EE] disabled:opacity-60"
          >
            {statusState.isLoading ? 'Updating...' : medication.isActive ? 'Mark as inactive' : 'Reactivate'}
          </button>
          <button
            type="button"
            onClick={handleDeleteMedication}
            disabled={deleteState.isLoading}
            className="rounded-full border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2] disabled:opacity-60"
          >
            {deleteState.isLoading ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={medicationRoutes.detail(medication.id)} className="rounded-full bg-[#1a2e22] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#274131]">
          Open medication
        </Link>
        <Link href={medicationRoutes.edit(medication.id)} className="rounded-full border border-[#e6ddd3] bg-white px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]">
          Edit
        </Link>
      </div>

      {urgency ? (
        <div className={`absolute bottom-0 left-0 right-0 h-1 rounded-b-2xl ${urgency.barClass}`} title={urgency.label} aria-label={urgency.label}>
          <span className="pointer-events-none absolute bottom-2 right-3 whitespace-nowrap rounded bg-[#1A2E22]/80 px-2 py-0.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
            {urgency.label}
          </span>
        </div>
      ) : null}
    </article>
  );
}
