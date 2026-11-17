'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { formatMedicationTime } from '@/lib/medication-time';
import { RecordDoseDialog } from '@/components/medications/record-dose-dialog';
import {
  useGetTodayDoseCountQuery,
  useGetDosesQuery,
  useRecordDoseMutation,
  useUndoDoseMutation,
} from '@/store/api/medicationsApi';
import { getMedicationErrorMessage } from '@/lib/medications';
import type { MedicationDose, MedicationDoseInput } from '@/types/medications';

type Props = {
  medicationId: string;
  medicationName: string;
  frequency: string | null;
};

function getMaxDailyDoses(frequency: string | null) {
  if (!frequency) return 1;
  const value = frequency.toLowerCase().trim();
  if (value === 'once daily' || value.includes('once')) return 1;
  if (value === 'twice daily' || value === 'bid' || value.includes('twice')) return 2;
  if (value === 'three times daily' || value === 'tid' || value.includes('three')) return 3;
  if (value === 'four times daily' || value === 'qid' || value.includes('four')) return 4;
  if (value.includes('as needed') || value.includes('prn')) return 99;
  return 1;
}

export function MedicationDoseTracker({ medicationId, medicationName, frequency }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [selectedDoseId, setSelectedDoseId] = useState<string | null>(null);
  const [confirmExtraDose, setConfirmExtraDose] = useState(false);
  const [recordDose, recordState] = useRecordDoseMutation();
  const [undoDose, undoState] = useUndoDoseMutation();
  const { data: countData } = useGetTodayDoseCountQuery({ medicationId });
  const { data: dosesData } = useGetDosesQuery({ medicationId });

  // Keep actioned rows for the dose count and ad-hoc history. Scheduled rows below are
  // rendered directly from their backend `scheduledAt` values, including pending/missed rows.
  const doses = (dosesData?.doses ?? []).filter((dose) => dose.takenAt !== null || dose.skipped);
  const dailyLimit = useMemo(() => getMaxDailyDoses(frequency), [frequency]);
  const scheduledDoses = useMemo(
    () => [...(dosesData?.doses ?? [])]
      .filter((dose) => dose.scheduledAt !== null)
      .sort((first, second) => first.scheduledAt!.localeCompare(second.scheduledAt!)),
    [dosesData?.doses],
  );

  async function submitDose(data: MedicationDoseInput, force = false) {
    try {
      const pendingScheduledDoseId = selectedDoseId ?? (dosesData?.doses ?? []).find((dose) => dose.scheduledAt && !dose.takenAt && !dose.skipped)?.id ?? null;
      if (data.skipped && !pendingScheduledDoseId) {
        toast.error('Please select a scheduled dose to skip.');
        return;
      }
      /*
        The daily cap is about *extra* doses, not scheduled ones.

        It used to apply to every write, including logging a slot the schedule itself had
        created — so a caregiver marking the second of two scheduled doses, after an extra
        one had been logged, was told "Maximum doses for today reached (2)" and could not
        record a dose the app had asked them to give. The cap is a safety check on somebody
        adding a dose by hand; a slot the schedule generated has already been counted.
      */
      if (!pendingScheduledDoseId) {
        if (!force && (countData?.count ?? 0) > 0 && (countData?.count ?? 0) < dailyLimit) {
          setConfirmExtraDose(true);
          return;
        }

        if ((countData?.count ?? 0) >= dailyLimit) {
          toast.error(`Maximum doses for today reached (${dailyLimit}).`);
          return;
        }
      }

      await recordDose({
        medicationId,
        data: {
          // `POST /doses` now requires the caller to say which dose they mean: a
          // `medicationDoseId` for a scheduled slot, or `isAdhoc` for one with no slot.
          // Scheduled rows send medicationDoseId; the header action remains an adhoc/manual dose.
          ...(data.skipped
            ? { medicationDoseId: pendingScheduledDoseId!, skipped: true, skipReason: data.skipReason }
            : pendingScheduledDoseId
              ? { medicationDoseId: pendingScheduledDoseId, takenAt: data.takenAt, notes: data.notes }
              : { isAdhoc: true, takenAt: data.takenAt, notes: data.notes }),
        },
      }).unwrap();

      setConfirmExtraDose(false);
      setShowModal(false);
      setSelectedDoseId(null);
      toast.success('Dose recorded.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not record this dose.'));
    }
  }

  async function handleUndo(doseId: string) {
    try {
      await undoDose({ medicationId, doseId }).unwrap();
      toast.success('Dose removed.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not remove this dose.'));
    }
  }

  return (
    <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#789087]">Dose Tracker</p>
          <h3 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#1A2E22]">
            {medicationName}
          </h3>
          <p className="mt-1 text-sm text-[#5c6d5f]">
            {doses.length} dose{doses.length === 1 ? '' : 's'} logged today
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setSelectedDoseId(null); setShowModal(true); }}
          className="rounded-lg bg-[#16803B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0D6D2D]"
        >
          Mark as taken
        </button>
      </div>

      {scheduledDoses.length > 0 ? (
        <div className="mt-4 rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-3">
          <p className="mb-3 text-sm font-medium text-[#5C6D5F]">Today&apos;s Schedule</p>
          <ul className="space-y-2">
            {scheduledDoses.map((dose) => {
              const isActioned = dose.takenAt !== null || dose.skipped;

              return (
                <li key={dose.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2">
                  <div className="flex items-center gap-2.5">
                    {isActioned ? (
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${dose.skipped ? 'border border-[#C9A66B] bg-[#FDF4E3] text-[#8B6A32]' : 'bg-[#3B6B4E] text-white'}`}>{dose.skipped ? '—' : 'OK'}</span>
                    ) : (
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${dose.isMissed ? 'border-[#c45c4a] bg-[#fdf4f2]' : 'border-[#DDE7E1] bg-white'}`} />
                    )}
                    <div>
                      <p className="text-sm font-medium text-[#1A2E22]">{formatMedicationTime(dose.scheduledAt)}</p>
                      {isActioned ? (
                        <p className="text-xs text-[#5C6D5F]">{dose.skipped ? `Skipped${dose.skipReason ? `: ${dose.skipReason}` : ''}` : `Taken at ${formatMedicationTime(dose.takenAt)}`}</p>
                      ) : (
                        <p className={`text-xs ${dose.isMissed ? 'text-[#c45c4a]' : 'text-[#8A9A8D]'}`}>{dose.isMissed ? 'Missed' : 'Pending'}</p>
                      )}
                    </div>
                  </div>
                  {isActioned ? (
                    <button
                      type="button"
                      onClick={() => handleUndo(dose.id)}
                      disabled={undoState.isLoading}
                      className="rounded-md border border-[#E8B8AE] bg-white px-2.5 py-1 text-xs font-semibold text-[#C45C4A] transition hover:bg-[#FFF0ED] disabled:opacity-50"
                    >
                      Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setSelectedDoseId(dose.id); setShowModal(true); }}
                      disabled={recordState.isLoading}
                      className="rounded-md border border-[#9FC8AA] bg-white px-2.5 py-1 text-xs font-semibold text-[#16803B] transition hover:bg-[#F3F8F4] disabled:opacity-50"
                    >
                      Log
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-4">
          <p className="text-sm font-medium text-[#5C6D5F]">Today&apos;s doses</p>
          {doses.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {doses.map((dose, index) => (
                <li key={dose.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2">
                  <div className="flex items-center gap-2 text-sm text-[#1A2E22]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#315C42]">{index + 1}</span>
                    <span>{formatMedicationTime(dose.takenAt)}</span>
                  </div>
                  <button type="button" onClick={() => handleUndo(dose.id)} disabled={undoState.isLoading} className="rounded-md border border-[#E8B8AE] bg-white px-3 py-1 text-xs font-semibold text-[#C45C4A]">
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[#5c6d5f]">No dose logged yet for today.</p>
          )}
        </div>
      )}

      <RecordDoseDialog
        open={showModal}
        medicationId={medicationId}
        doseId={selectedDoseId}
        isPending={recordState.isLoading}
        confirmExtraDose={confirmExtraDose}
        onCancel={() => {
          setShowModal(false);
          setConfirmExtraDose(false);
          setSelectedDoseId(null);
        }}
        onConfirm={(data) => void submitDose(data, confirmExtraDose)}
      />
    </section>
  );
}
