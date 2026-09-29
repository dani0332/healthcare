'use client';

import { useMemo } from 'react';
import { useListProfileDosesQuery } from '@/store/api/medicationsApi';

type Props = { profileId: string };

function localDate(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function statusForDose(dose: { takenAt: string | null; skipped: boolean; isMissed: boolean }) {
  if (dose.takenAt) return { label: 'Taken', className: 'bg-[#EBF4EE] text-[#315C42]' };
  if (dose.skipped) return { label: 'Skipped', className: 'bg-[#FDF4E3] text-[#7A5F1A]' };
  if (dose.isMissed) return { label: 'Missed', className: 'bg-[#FDF4E3] text-[#8B6A32]' };
  return { label: 'Pending', className: 'bg-[#F3EEE8] text-[#5C6D5F]' };
}

export function MedicationDoseHistoryTable({ profileId }: Props) {
  const { data, isLoading, isError } = useListProfileDosesQuery({ profileId, start: localDate(-61), end: localDate(0) }, { skip: !profileId });
  const doses = useMemo(() => data?.doses ?? [], [data?.doses]);

  return (
    <section className="mt-6 overflow-hidden rounded-xl border border-[#DDE7E1] bg-white" aria-labelledby="dose-history-title">
      <div className="border-b border-[#E7ECE9] px-6 py-5">
        <h2 id="dose-history-title" className="text-xl font-semibold text-[#1A2E22]">Medication Dose History</h2>
        <p className="mt-1 text-sm text-[#789087]">Recent medication doses and their recorded status.</p>
      </div>
      {isLoading ? <p className="px-6 py-8 text-sm text-[#5C6D5F]">Loading dose history...</p> : isError ? <p className="px-6 py-8 text-sm text-[#9B4336]">We could not load dose history right now.</p> : (
        <div className="welluna-card-scrollbar max-h-[990px] overflow-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
            <thead className="bg-[#F5F8F6] text-[13px] uppercase tracking-[0.02em] text-[#1A2E22]">
              <tr>
                <th className="px-12 py-4 font-semibold">Medication Name</th>
                <th className="px-4 py-4 font-semibold">Dosage</th>
                <th className="px-4 py-4 font-semibold">Status</th>
                <th className="px-4 py-4 font-semibold">Scheduled Time</th>
                <th className="px-4 py-4 font-semibold">Taken At</th>
                <th className="px-4 py-4 font-semibold">Skip Reason</th>
                <th className="px-4 py-4 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9] text-[#1A2E22]">
              {doses.map((dose) => {
                const status = statusForDose(dose);
                return <tr key={dose.id} className="h-[94px] hover:bg-[#FBFDFC]">
                  <td className="px-12 py-4 font-semibold">{dose.medicationName ?? '—'}</td>
                  <td className="px-4 py-4">{dose.medicationDosage ?? '—'}</td>
                  <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span></td>
                  <td className="px-4 py-4">{formatDateTime(dose.scheduledAt)}</td>
                  <td className="px-4 py-4">{formatDateTime(dose.takenAt)}</td>
                  <td className="max-w-[220px] px-4 py-4">{dose.skipReason ?? '—'}</td>
                  <td className="max-w-[240px] px-4 py-4">{dose.notes ?? '—'}</td>
                </tr>;
              })}
            </tbody>
          </table>
          {!doses.length ? <p className="px-6 py-8 text-center text-sm text-[#789087]">No dose history found.</p> : null}
        </div>
      )}
    </section>
  );
}
