'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DoseLogEditDialog } from '@/components/medications/dose-log-edit-dialog';
import { createXlsxWorkbook } from '@/lib/xlsx';
import { useLazyListProfileDosesQuery, useListProfileDosesQuery } from '@/store/api/medicationsApi';
import type { MedicationDose } from '@/types/medications';

type Props = { profileId: string; canEdit?: boolean };

function localDate(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Every time in this table is written in the **care profile's** zone, named beneath the
 * heading, not in the reader's.
 *
 * It used to call `toLocaleString` with no zone, which reads the browser's. A daughter in
 * London and a son in Chicago, looking at the same log for the same parent, were shown
 * different clock times against the same dose and different *days* against the evening
 * ones. Whether a tablet was given on Tuesday or Wednesday is not a matter of where you
 * happen to be reading about it.
 */
function formatDateTime(value: string | null, timeZone?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    ...(timeZone ? { timeZone } : {}),
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function statusForDose(dose: { takenAt: string | null; skipped: boolean; isMissed: boolean }) {
  if (dose.takenAt) return { label: 'Taken', className: 'border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]' };
  if (dose.skipped) return { label: 'Skipped', className: 'border border-[#DCE4DE] bg-[#F5F8F6] text-[#5C6D5F]' };
  if (dose.isMissed) return { label: 'Missed', className: 'border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]' };
  return { label: 'Pending', className: 'border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]' };
}

export function MedicationDoseHistoryTable({ profileId, canEdit = true }: Props) {
  const { data, isLoading, isError } = useListProfileDosesQuery({ profileId, start: localDate(-61), end: localDate(0) }, { skip: !profileId });
  const [fetchDosePage] = useLazyListProfileDosesQuery();
  const [isExporting, setIsExporting] = useState(false);
  const [editing, setEditing] = useState<MedicationDose | null>(null);
  const doses = useMemo(() => data?.doses ?? [], [data?.doses]);
  // Named by the server rather than guessed. See `formatDateTime`.
  const timezone = data?.timezone;

  async function handleExport() {
    if (!profileId || isExporting) return;

    setIsExporting(true);
    try {
      const limit = 50;
      const exportDoses: MedicationDose[] = [];
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        const page = await fetchDosePage({ profileId, start: localDate(-29), end: localDate(0), limit, offset }).unwrap();
        exportDoses.push(...page.doses);
        hasMore = Boolean(page.hasMore);
        offset += page.doses.length;
        if (!page.doses.length) break;
      }

      if (!exportDoses.length) {
        toast.info('No medication doses were recorded in the last 30 days.');
        return;
      }

      const rows = exportDoses.map((dose) => ({
        'Medication Name': dose.medicationName ?? '—',
        Dosage: dose.medicationDosage ?? '—',
        Status: statusForDose(dose).label,
        'Scheduled Time': formatDateTime(dose.scheduledAt, timezone),
        'Taken At': formatDateTime(dose.takenAt, timezone),
        'Logged By': dose.loggedBy?.fullName ?? '—',
        'Recorded At': formatDateTime(dose.recordedAt, timezone),
        'Skip Reason': dose.skipReason ?? '—',
        Notes: dose.notes ?? '—',
      }));
      const workbookData = createXlsxWorkbook(rows, 'Medication Dose History');
      const blob = new Blob([workbookData], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `welluna-medication-dose-history-last-30-days-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${exportDoses.length} medication ${exportDoses.length === 1 ? 'dose' : 'doses'}.`);
    } catch {
      toast.error('Could not export medication dose history. Please try again.');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <section className="mt-6 overflow-hidden rounded-xl border border-[#DDE7E1] bg-white" aria-labelledby="dose-history-title">
      <div className="flex flex-col gap-4 border-b border-[#E7ECE9] px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="dose-history-title" className="text-xl font-semibold text-[#1A2E22]">Medication Dose History</h2>
          <p className="mt-1 text-sm text-[#789087]">
            Every dose of the last 60 days, taken or missed, with who recorded it.
            {timezone ? ` Times are in the care profile's time zone (${timezone}).` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={isExporting || !profileId}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4DE] px-3 text-xs font-medium text-[#1A2E22] transition hover:bg-[#EBF4EE] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isExporting ? 'Preparing export...' : '↥\u00a0 Export'}
        </button>
      </div>
      {isLoading ? <p className="px-6 py-8 text-sm text-[#5C6D5F]">Loading dose history...</p> : isError ? <p className="px-6 py-8 text-sm text-[#9B4336]">We could not load dose history right now.</p> : (
        <div className="welluna-card-scrollbar max-h-[990px] overflow-auto">
          <table className="w-full min-w-[1380px] border-collapse text-left text-sm">
            <thead className="bg-[#F5F8F6] text-[13px] uppercase tracking-[0.02em] text-[#1A2E22]">
              <tr>
                <th className="px-12 py-4 font-semibold">Medication Name</th>
                <th className="px-4 py-4 font-semibold">Dosage</th>
                <th className="px-4 py-4 font-semibold">Status</th>
                <th className="px-4 py-4 font-semibold">Scheduled Time</th>
                <th className="px-4 py-4 font-semibold">Taken At</th>
                <th className="px-4 py-4 font-semibold">Logged By</th>
                <th className="px-4 py-4 font-semibold">Recorded At</th>
                <th className="px-4 py-4 font-semibold">Skip Reason</th>
                <th className="px-4 py-4 font-semibold">Notes</th>
                {canEdit ? <th className="px-4 py-4 font-semibold"><span className="sr-only">Edit</span></th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9] text-[#1A2E22]">
              {doses.map((dose) => {
                const status = statusForDose(dose);
                return <tr key={dose.id} className="h-14 align-middle hover:bg-[#FBFDFC]">
                  <td className="px-12 py-2.5 font-semibold">{dose.medicationName ?? '—'}</td>
                  <td className="px-4 py-2.5">{dose.medicationDosage ?? '—'}</td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span></td>
                  <td className="px-4 py-2.5">{formatDateTime(dose.scheduledAt, timezone)}</td>
                  <td className="px-4 py-2.5">{formatDateTime(dose.takenAt, timezone)}</td>
                  <td className="px-4 py-2.5">{dose.loggedBy?.fullName ?? '—'}</td>
                  <td className="px-4 py-2.5">{formatDateTime(dose.recordedAt, timezone)}</td>
                  <td className="max-w-[220px] px-4 py-2.5">{dose.skipReason ?? '—'}</td>
                  <td className="max-w-[240px] px-4 py-2.5">{dose.notes ?? '—'}</td>
                  {canEdit ? (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setEditing(dose)}
                        className="rounded-md border border-[#DCE4DE] px-3 py-1 text-xs font-semibold text-[#16803B] transition hover:bg-[#EBF4EE]"
                      >
                        Edit
                      </button>
                    </td>
                  ) : null}
                </tr>;
              })}
            </tbody>
          </table>
          {!doses.length ? <p className="px-6 py-8 text-center text-sm text-[#789087]">No dose history found.</p> : null}
        </div>
      )}
      {editing ? (
        <DoseLogEditDialog
          dose={editing}
          timezone={timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}
