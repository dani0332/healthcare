'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  useGetTodayDoseCountQuery,
  useGetDosesQuery,
  useRecordDoseMutation,
  useUndoDoseMutation,
} from '@/store/api/medicationsApi';
import { getMedicationErrorMessage } from '@/lib/medications';
import type { MedicationDose } from '@/types/medications';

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

function getScheduledTimes(frequency: string | null): string[] {
  if (!frequency) return [];
  const value = frequency.toLowerCase().trim();
  if (value === 'once daily' || value.includes('once')) return ['09:00'];
  if (value === 'twice daily' || value === 'bid' || value.includes('twice')) return ['09:00', '21:00'];
  if (value === 'three times daily' || value === 'tid' || value.includes('three')) return ['08:00', '14:00', '20:00'];
  if (value === 'four times daily' || value === 'qid' || value.includes('four')) return ['08:00', '12:00', '16:00', '20:00'];
  return [];
}

function toLocalDateTimeInput(value?: string | null) {
  const date = value ? new Date(value) : new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatTime(value: string | null) {
  if (!value) return 'Unknown time';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function getDoseIdForSlot(doses: MedicationDose[], slotTime: string, slotIndex: number) {
  const slotDoses = doses
    .filter((dose) => dose.scheduledAt && !dose.takenAt && !dose.skipped)
    .sort((first, second) => first.scheduledAt!.localeCompare(second.scheduledAt!));
  const exactMatch = slotDoses.find((dose) => dose.scheduledAt!.slice(11, 16) === slotTime);
  return exactMatch?.id ?? slotDoses[slotIndex]?.id ?? null;
}

export function MedicationDoseTracker({ medicationId, medicationName, frequency }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [dateTimeValue, setDateTimeValue] = useState(toLocalDateTimeInput());
  const [doseNote, setDoseNote] = useState('');
  const [isSkipped, setIsSkipped] = useState(false);
  const [skipReason, setSkipReason] = useState('');
  const [selectedDoseId, setSelectedDoseId] = useState<string | null>(null);
  const [confirmExtraDose, setConfirmExtraDose] = useState(false);
  const [recordDose, recordState] = useRecordDoseMutation();
  const [undoDose, undoState] = useUndoDoseMutation();
  const { data: countData } = useGetTodayDoseCountQuery({ medicationId });
  const { data: dosesData } = useGetDosesQuery({ medicationId });

  // `/doses` now returns every state, not just taken ones. This component still assumes
  // every row it receives was logged — it counts them, and pairs them to slots by position.
  // Filtering here keeps today's behaviour exactly while that rewrite is pending; drop the
  // filter and use `scheduledAt` for real slot binding when it happens.
  const doses = (dosesData?.doses ?? []).filter((dose) => dose.takenAt !== null || dose.skipped);
  const dailyLimit = useMemo(() => getMaxDailyDoses(frequency), [frequency]);
  const slots = useMemo(() => getScheduledTimes(frequency), [frequency]);

  async function submitDose(force = false) {
    try {
      const pendingScheduledDoseId = selectedDoseId ?? (dosesData?.doses ?? []).find((dose) => dose.scheduledAt && !dose.takenAt && !dose.skipped)?.id ?? null;
      if (isSkipped && !pendingScheduledDoseId) {
        toast.error('Please select a scheduled dose to skip.');
        return;
      }
      if (!force && (countData?.count ?? 0) > 0 && (countData?.count ?? 0) < dailyLimit) {
        setConfirmExtraDose(true);
        return;
      }

      if ((countData?.count ?? 0) >= dailyLimit) {
        toast.error(`Maximum doses for today reached (${dailyLimit}).`);
        return;
      }

      await recordDose({
        medicationId,
        data: {
          // `POST /doses` now requires the caller to say which dose they mean: a
          // `medicationDoseId` for a scheduled slot, or `isAdhoc` for one with no slot.
          // Scheduled rows send medicationDoseId; the header action remains an adhoc/manual dose.
          ...(isSkipped
            ? { medicationDoseId: pendingScheduledDoseId!, skipped: true, skipReason: skipReason.trim() || undefined }
            : pendingScheduledDoseId
              ? { medicationDoseId: pendingScheduledDoseId, takenAt: new Date(dateTimeValue).toISOString(), notes: doseNote.trim() || undefined }
              : { isAdhoc: true, takenAt: new Date(dateTimeValue).toISOString(), notes: doseNote.trim() || undefined }),
        },
      }).unwrap();

      setConfirmExtraDose(false);
      setShowModal(false);
      setDateTimeValue(toLocalDateTimeInput());
      setDoseNote('');
      setIsSkipped(false);
      setSkipReason('');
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
    <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Dose tracker xx</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
            {medicationName}
          </h3>
          <p className="mt-1 text-sm text-[#5c6d5f]">
            {doses.length} dose{doses.length === 1 ? '' : 's'} logged today
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setSelectedDoseId(null); setShowModal(true); }}
          className="rounded-full bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#315C42]"
        >
          Mark as taken
        </button>
      </div>

      {slots.length > 0 ? (
        <div className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Today&apos;s Schedule</p>
          <ul className="space-y-2">
            {slots.map((slotTime, index) => {
              const dose = doses[index] ?? null;
              const scheduledDoseId = getDoseIdForSlot(dosesData?.doses ?? [], slotTime, index);
              const [hours, minutes] = slotTime.split(':').map(Number);
              const slotDate = new Date();
              slotDate.setHours(hours ?? 0, minutes ?? 0, 0, 0);
              const label = slotDate.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
              const isPast = slotDate.getTime() < Date.now();

              return (
                <li key={slotTime} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2">
                  <div className="flex items-center gap-2.5">
                    {dose ? (
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${dose.skipped ? 'border border-[#C9A66B] bg-[#FDF4E3] text-[#8B6A32]' : 'bg-[#3B6B4E] text-white'}`}>{dose.skipped ? '—' : 'OK'}</span>
                    ) : (
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${isPast ? 'border-[#c45c4a] bg-[#fdf4f2]' : 'border-[#E8E0D8] bg-white'}`} />
                    )}
                    <div>
                      <p className="text-sm font-medium text-[#1A2E22]">{label}</p>
                      {dose ? (
                        <p className="text-xs text-[#5C6D5F]">{dose.skipped ? `Skipped${dose.skipReason ? `: ${dose.skipReason}` : ''}` : `Taken at ${formatTime(dose.takenAt)}`}</p>
                      ) : (
                        <p className={`text-xs ${isPast ? 'text-[#c45c4a]' : 'text-[#8A9A8D]'}`}>{isPast ? 'Missed' : 'Pending'}</p>
                      )}
                    </div>
                  </div>
                  {dose ? (
                    <button
                      type="button"
                      onClick={() => handleUndo(dose.id)}
                      disabled={undoState.isLoading}
                      className="rounded-full border border-[#c45c4a]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#9b4336] transition hover:bg-[#fdf4f2] disabled:opacity-50"
                    >
                      Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setSelectedDoseId(scheduledDoseId); setShowModal(true); }}
                      disabled={recordState.isLoading}
                      className="rounded-full border border-[#3B6B4E]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#315C42] transition hover:bg-[#EBF4EE] disabled:opacity-50"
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
        <div className="mt-4 rounded-[1.25rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Today&apos;s doses</p>
          {doses.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {doses.map((dose, index) => (
                <li key={dose.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2">
                  <div className="flex items-center gap-2 text-sm text-[#1A2E22]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#315C42]">{index + 1}</span>
                    <span>{formatTime(dose.takenAt)}</span>
                  </div>
                  <button type="button" onClick={() => handleUndo(dose.id)} disabled={undoState.isLoading} className="rounded-full border border-[#c45c4a]/25 bg-white px-3 py-1 text-xs font-semibold text-[#9b4336]">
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

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a2e22]/45 px-4 py-8 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_24px_60px_rgba(26,46,34,0.2)]">
            <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">Record dose</h3>
            <p className="mt-2 text-sm text-[#5c6d5f]">Confirm the time this dose was taken.</p>
            <label className="mt-4 block text-sm font-medium text-[#2d4a38]" htmlFor={`dose-${medicationId}`}>
              Time taken
            </label>
            <input
              id={`dose-${medicationId}`}
              type="datetime-local"
              value={dateTimeValue}
              onChange={(event) => setDateTimeValue(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2 disabled:cursor-not-allowed disabled:border-[#DDE7E1] disabled:bg-[#F3EEE8] disabled:text-[#9AA79E] disabled:opacity-70"
              disabled={isSkipped}
            />

            <label className="mt-4 block text-sm font-medium text-[#2d4a38]" htmlFor={`dose-note-${medicationId}`}>
              Note
            </label>
            <textarea
              id={`dose-note-${medicationId}`}
              value={doseNote}
              onChange={(event) => setDoseNote(event.target.value)}
              disabled={isSkipped}
              rows={3}
              placeholder="Add a note about this dose"
              className="mt-1 w-full resize-none rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2 disabled:cursor-not-allowed disabled:border-[#DDE7E1] disabled:bg-[#F3EEE8] disabled:text-[#9AA79E] disabled:placeholder:text-[#9AA79E] disabled:opacity-70"
            />

            <label className="mt-4 flex items-center gap-2 text-sm font-medium text-[#2d4a38]">
              <input type="checkbox" checked={isSkipped} onChange={(event) => setIsSkipped(event.target.checked)} className="h-4 w-4 accent-[#3B6B4E]" />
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
                  rows={3}
                  placeholder="e.g. Forgot to take the medicine"
                  className="mt-1 w-full resize-none rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2"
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
                onClick={() => {
                  setShowModal(false);
                  setConfirmExtraDose(false);
                  setDoseNote('');
                  setIsSkipped(false);
                  setSkipReason('');
                  setSelectedDoseId(null);
                }}
                className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => submitDose(confirmExtraDose)}
                disabled={recordState.isLoading}
                className="rounded-full bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white"
              >
                {recordState.isLoading ? 'Saving…' : confirmExtraDose ? 'Record another dose' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
