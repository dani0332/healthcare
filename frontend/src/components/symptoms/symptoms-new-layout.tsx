'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { caregiverGuideRoutes } from '@/lib/routes';
import type { SymptomEntry } from '@/types/symptoms';
import { SymptomForm } from './symptom-form';

type SymptomsNewLayoutProps = {
  profileId: string;
  profileName: string;
  symptoms: SymptomEntry[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  filter: string;
  onFilterChange: (value: string) => void;
  onViewPhoto: (symptomId: string) => void;
  onDelete: (symptomId: string) => void;
  photoIsLoading: boolean;
  deleteIsLoading: boolean;
  entryError: string | null;
  reportHref: string;
  onExport: () => void;
};

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  if (isToday) {
    return `Today, ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  }

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function severityTone(severity: number | null) {
  if ((severity ?? 0) >= 7) return 'bg-[#FDE7E5] text-[#A2382F]';
  if ((severity ?? 0) >= 4) return 'bg-[#FFF0D3] text-[#9A6111]';
  return 'bg-[#E4F4E8] text-[#17713A]';
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <section className="rounded-xl border border-[#DCE8E0] bg-white px-5 py-4">
      <p className="text-xs font-medium text-[#789087]">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-[-0.04em] text-[#263A30]">{value}</p>
      <p className="mt-1 text-xs text-[#789087]">{detail}</p>
    </section>
  );
}

export function SymptomsNewLayout({
  profileId,
  profileName,
  symptoms,
  isLoading,
  isFetching,
  isError,
  filter,
  onFilterChange,
  onViewPhoto,
  onDelete,
  photoIsLoading,
  deleteIsLoading,
  entryError,
  reportHref,
  onExport,
}: SymptomsNewLayoutProps) {
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [recentView, setRecentView] = useState<'table' | 'timeline'>('table');

  const orderedSymptoms = useMemo(
    () => [...symptoms].sort((left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime()),
    [symptoms],
  );
  const filteredSymptoms = useMemo(
    () => (filter ? orderedSymptoms.filter((entry) => entry.symptom === filter) : orderedSymptoms),
    [filter, orderedSymptoms],
  );
  const distinctSymptoms = useMemo(
    () => Array.from(new Set(symptoms.map((entry) => entry.symptom).filter(Boolean))).sort((left, right) => left.localeCompare(right)),
    [symptoms],
  );

  const summary = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const thisMonth = symptoms.filter((entry) => new Date(entry.occurredAt).getTime() >= monthStart);
    const lastThirtyDays = symptoms.filter((entry) => new Date(entry.occurredAt).getTime() >= thirtyDaysAgo);
    const severityValues = symptoms.map((entry) => entry.severity ?? 0).filter((value) => value > 0);
    const highestSeverity = severityValues.length > 0 ? Math.max(...severityValues) : 0;
    const latest = orderedSymptoms[0];

    return {
      thisMonth: thisMonth.length,
      lastThirtyDays: lastThirtyDays.length,
      highestSeverity,
      latest: latest ? `${latest.symptom} (${latest.severity ?? 0}/10)` : 'No symptoms logged',
      latestWhen: latest ? formatWhen(latest.occurredAt) : 'Start logging to see your latest entry',
    };
  }, [orderedSymptoms, symptoms]);

  return (
    <>
      <section className="rounded-2xl border border-[#DCE8E0] bg-[#F8FCF9] px-5 py-5 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2D6A4F]">Journal</p>
        <h2 className="mt-1 font-display text-2xl font-medium tracking-[-0.03em] text-[#263A30]">Symptoms for {profileName}</h2>
        <p className="mt-1 text-sm leading-6 text-[#789087]">Track symptoms, severity, and patterns to help you and your care team make informed decisions.</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="This Month" value={String(summary.thisMonth)} detail="Symptoms logged" />
        <SummaryCard label="Most Severe" value={`${summary.highestSeverity}/10`} detail="Highest severity" />
        <SummaryCard label="Last 30 Days" value={String(summary.lastThirtyDays)} detail="Total logged" />
        <section className="rounded-xl border border-[#DCE8E0] bg-white px-5 py-4">
          <p className="text-xs font-medium text-[#789087]">Last Logged</p>
          <p className="mt-2 truncate text-lg font-bold text-[#263A30]" title={summary.latest}>{summary.latestWhen}</p>
          <p className="mt-1 truncate text-xs text-[#789087]" title={summary.latest}>{summary.latest}</p>
        </section>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,416px)_minmax(0,1fr)]">
        <SymptomForm profileId={profileId} variant="new" />

        <section className="overflow-hidden rounded-2xl border border-[#DCE8E0] bg-white">
          <div className="border-b border-[#DCE8E0] px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#263A30]">Recent Symptoms</h2>
                <p className="mt-1 text-xs text-[#789087]">Review the latest entries in your symptom journal.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={reportHref} className="inline-flex min-h-9 items-center rounded-lg border border-[#108135] px-3 py-2 text-xs font-semibold text-[#108135] transition hover:bg-[#F1F8F3]">
                  Generate report
                </Link>
                <button type="button" onClick={onExport} disabled={filteredSymptoms.length === 0} className="inline-flex min-h-9 items-center rounded-lg border border-[#DCE8E0] px-3 py-2 text-xs font-semibold text-[#2D4A38] transition hover:border-[#108135] hover:bg-[#F1F8F3] disabled:cursor-not-allowed disabled:opacity-50">
                  Export PDF
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-[#DCE8E0] bg-[#F1F8F3] p-1" aria-label="Symptom log view">
                <button type="button" onClick={() => setRecentView('table')} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${recentView === 'table' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:text-[#1A2E22]'}`}>Table</button>
                <button type="button" onClick={() => setRecentView('timeline')} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${recentView === 'timeline' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:text-[#1A2E22]'}`}>Timeline</button>
              </div>
              <div className="relative">
                <button type="button" aria-haspopup="listbox" aria-expanded={filterMenuOpen} onClick={() => setFilterMenuOpen((open) => !open)} className="inline-flex min-h-9 min-w-[148px] items-center justify-between gap-3 rounded-lg border border-[#DCE8E0] bg-white px-3 py-2 text-xs font-semibold text-[#2D4A38] transition hover:border-[#108135]">
                  <span className="truncate">{filter || 'All symptoms'}</span>
                  <svg className={`h-3.5 w-3.5 shrink-0 transition-transform ${filterMenuOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" aria-hidden><path d="M5 7.5 10 12.5 15 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                {filterMenuOpen ? (
                  <div role="listbox" className="absolute right-0 z-30 mt-2 max-h-64 w-52 overflow-y-auto rounded-xl border border-[#DCE8E0] bg-white p-2 text-sm shadow-[0_16px_36px_rgba(26,46,34,0.14)]">
                    {['', ...distinctSymptoms].map((item) => {
                      const label = item || 'All symptoms';
                      const selected = item === filter;
                      return <button key={label} type="button" role="option" aria-selected={selected} onClick={() => { onFilterChange(item); setFilterMenuOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${selected ? 'bg-[#F1F8F3] text-[#1A2E22]' : 'text-[#5C6D5F] hover:bg-[#F7FBF8] hover:text-[#1A2E22]'}`}><span className="truncate">{label}</span>{selected ? <span className="text-[#108135]">✓</span> : null}</button>;
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {entryError ? <p className="mx-5 mt-4 rounded-lg border border-[#E4B4AD] bg-[#FDF4F2] px-3 py-2 text-xs text-[#7A3D32] sm:mx-6">{entryError}</p> : null}

          {isLoading || isFetching ? (
            <div className="p-8 text-center text-sm text-[#789087]">Loading symptom journal...</div>
          ) : isError ? (
            <div className="p-8 text-center text-sm text-[#7A3D32]">We could not load symptoms right now.</div>
          ) : filteredSymptoms.length === 0 ? (
            <div className="m-5 rounded-xl border border-dashed border-[#CFE2D5] bg-[#F8FCF9] px-5 py-10 text-center sm:m-6">
              <p className="text-sm font-semibold text-[#263A30]">No symptoms logged yet</p>
              <p className="mt-2 text-xs leading-5 text-[#789087]">Start logging symptoms to identify patterns and share accurate information with your care circle or doctor.</p>
            </div>
          ) : recentView === 'table' ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-[#DCE8E0] bg-[#F1F8F3] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#789087]"><tr><th className="px-5 py-3">Symptom</th><th className="px-3 py-3">Severity</th><th className="px-3 py-3">When it occurred</th><th className="px-3 py-3">Duration</th><th className="px-3 py-3">Notes</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-[#E7EEE9]">{filteredSymptoms.map((entry) => <tr key={entry.id} className="align-top transition hover:bg-[#F8FCF9]"><td className="px-5 py-4 font-semibold text-[#263A30]">{entry.symptom}</td><td className="px-3 py-4"><span className={`inline-flex rounded-md px-2 py-1 text-xs font-bold ${severityTone(entry.severity)}`}>{entry.severity ?? 0}/10</span></td><td className="whitespace-nowrap px-3 py-4 text-xs text-[#5C6D5F]">{formatWhen(entry.occurredAt)}</td><td className="px-3 py-4 text-xs text-[#5C6D5F]">{entry.duration || '-'}</td><td className="max-w-[190px] px-3 py-4 text-xs text-[#789087]"><span className="line-clamp-2">{entry.notes || '-'}</span></td><td className="px-5 py-4 text-right"><TableActionsMenu label={`Actions for ${entry.symptom}`} items={[...(entry.photoUrl ? [{ label: 'View photo', onSelect: () => onViewPhoto(entry.id), disabled: photoIsLoading }] : []), { label: 'Delete', onSelect: () => onDelete(entry.id), disabled: deleteIsLoading, destructive: true }]} /></td></tr>)}</tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-5 p-5 sm:p-6">{filteredSymptoms.map((entry) => <article key={entry.id} className="relative border-l-2 border-[#CFE2D5] pl-5"><span className="absolute -left-[7px] top-1.5 size-3 rounded-full border-2 border-white bg-[#108135] shadow" aria-hidden /><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#263A30]">{entry.symptom}</h3><p className="mt-1 text-xs text-[#789087]">{formatWhen(entry.occurredAt)}</p></div><div className="flex items-center gap-2"><span className={`rounded-md px-2 py-1 text-xs font-bold ${severityTone(entry.severity)}`}>{entry.severity ?? 0}/10</span><TableActionsMenu label={`Actions for ${entry.symptom}`} items={[...(entry.photoUrl ? [{ label: 'View photo', onSelect: () => onViewPhoto(entry.id), disabled: photoIsLoading }] : []), { label: 'Delete', onSelect: () => onDelete(entry.id), disabled: deleteIsLoading, destructive: true }]} /></div></div>{entry.duration ? <p className="mt-2 text-xs text-[#5C6D5F]">Duration: {entry.duration}</p> : null}{entry.notes ? <p className="mt-2 text-xs leading-5 text-[#789087]">{entry.notes}</p> : null}</article>)}</div>
          )}
          <p className="border-t border-[#E7EEE9] px-5 py-3 text-xs text-[#789087] sm:px-6">Showing {filteredSymptoms.length} of {symptoms.length} symptoms</p>
        </section>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DCE8E0] bg-[#F8FCF9] px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3"><span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E4F4E8] text-lg text-[#108135]" aria-hidden>✓</span><div><h2 className="text-sm font-bold text-[#263A30]">No symptoms logged yet?</h2><p className="mt-1 text-xs leading-5 text-[#789087]">Start logging to identify patterns and share accurate information with your care circle or doctor.</p></div></div>
        <Link href={caregiverGuideRoutes.list} className="inline-flex min-h-9 items-center rounded-lg border border-[#108135] px-4 py-2 text-xs font-semibold text-[#108135] transition hover:bg-white">Learn More</Link>
      </section>
    </>
  );
}
