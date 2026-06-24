'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { EmptySymptoms } from '@/components/empty-states/empty-symptoms';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, profileRoutes, reportRoutes } from '@/lib/routes';
import { useAppSelector } from '@/store/hooks';
import { useDeleteSymptomMutation, useGetSymptomsQuery } from '@/store/api/symptomsApi';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';
import type { SymptomEntry } from '@/types/symptoms';
import { SymptomForm } from './symptom-form';

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatGroupDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function toDateKey(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 10);
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function severityStyle(severity: number | null) {
  const safeSeverity = Math.min(10, Math.max(1, severity ?? 1));
  const tone = (safeSeverity - 1) / 9;
  const hue = 120 - tone * 120;
  return { backgroundColor: `hsl(${hue}, 55%, 42%)` };
}

function openSymptomReport(profileName: string, rows: SymptomEntry[]) {
  const body = rows
    .map(
      (row) =>
        `<tr><td>${formatWhen(row.occurredAt)}</td><td>${row.symptom.replace(/</g, '')}</td><td>${row.severity ?? ''}</td><td>${(row.duration ?? '').replace(/</g, '')}</td><td>${(row.notes ?? '').replace(/</g, '')}</td></tr>`,
    )
    .join('');

  const printWindow = window.open('', '_blank', 'noopener,noreferrer,width=900,height=1100');
  if (!printWindow) {
    return;
  }

  printWindow.document.write(`<!DOCTYPE html><html><head><title>Symptom report</title><style>
    body{font-family:system-ui,sans-serif;padding:24px;color:#1a2e22;}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px;}
    th,td{border:1px solid #e8e0d8;padding:8px;text-align:left;}
    th{background:#f3eee8;}
  </style></head><body>
  <h1>${profileName} — symptom journal (last 30 days)</h1>
  <p>For reference only. Consult your doctor for medical advice.</p>
  <table><thead><tr><th>When</th><th>Symptom</th><th>Severity</th><th>Duration</th><th>Notes</th></tr></thead><tbody>${body}</tbody></table>
  </body></html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

export function SymptomsPageClient() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const [filter, setFilter] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);
  const [deleteSymptom, deleteState] = useDeleteSymptomMutation();

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const profileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? 'Profile';

  const { data: symptoms = [], isLoading, isFetching, isError } = useGetSymptomsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
        }
      : {},
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedPhotoUrl(null);
      }
    };

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<string, SymptomEntry[]>();

    for (const entry of symptoms) {
      const key = toDateKey(entry.occurredAt);
      const group = map.get(key) ?? [];
      group.push(entry);
      map.set(key, group);
    }

    return Array.from(map.entries())
      .sort((left, right) => (left[0] < right[0] ? 1 : -1))
      .map(([ymd, items]) => ({
        ymd,
        dateLabel: formatGroupDate(items[0]?.occurredAt ?? ymd),
        items: items.sort((left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime()),
      }));
  }, [symptoms]);

  const filteredGroups = useMemo(() => {
    if (!filter.trim()) {
      return grouped;
    }

    return grouped
      .map((group) => ({
        ...group,
        items: group.items.filter((entry) => entry.symptom === filter),
      }))
      .filter((group) => group.items.length > 0);
  }, [filter, grouped]);

  const flatRows = useMemo(() => grouped.flatMap((group) => group.items), [grouped]);
  const distinctSymptoms = useMemo(
    () =>
      Array.from(new Set(symptoms.map((entry) => entry.symptom).filter(Boolean))).sort((left, right) =>
        left.localeCompare(right),
      ),
    [symptoms],
  );

  async function handleDelete(symptomId: string) {
    if (!resolvedProfileId || !window.confirm('Remove this symptom entry?')) {
      return;
    }

    setEntryError(null);

    try {
      await deleteSymptom({ symptomId, profileId: resolvedProfileId }).unwrap();
    } catch (error) {
      setEntryError(getApiErrorMessage(error, 'Could not delete entry.'));
    }
  }

  if (!isProfilesLoading && (profiles?.length ?? 0) === 0) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profiles required</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">Create a care profile first</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Symptoms are attached to care profiles, not directly to the account. Create a profile first, then return here to start logging patterns.
          </p>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]">
            Create care profile
          </Link>
        </div>
      </section>
    );
  }

  return (
    <main className="space-y-8">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <Link href={authRoutes.dashboard} className="text-sm font-medium text-[#45785A] hover:underline">
          ← Dashboard
        </Link>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Journal</p>
          <h1 className="font-display text-3xl font-medium text-[#1A2E22]">Symptoms for {profileName}</h1>
        </header>
      </section>

      {resolvedProfileId ? <SymptomForm profileId={resolvedProfileId} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${reportRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId ?? '')}`}
            className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] hover:bg-[#EBF4EE]"
          >
            Generate report (all health)
          </Link>
          <button
            type="button"
            onClick={() => openSymptomReport(profileName, flatRows)}
            disabled={flatRows.length === 0}
            className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            Doctor visit report (symptoms)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full border border-[#E8E0D8] bg-white p-1" aria-label="Symptom log view">
            <button type="button" onClick={() => setViewMode('table')} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${viewMode === 'table' ? 'bg-[#1A2E22] text-white' : 'text-[#5C6D5F]'}`}>Table</button>
            <button type="button" onClick={() => setViewMode('timeline')} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${viewMode === 'timeline' ? 'bg-[#1A2E22] text-white' : 'text-[#5C6D5F]'}`}>Timeline</button>
          </div>
          <label className="text-sm font-medium text-[#2d4a38]" htmlFor="symptoms-filter">
            Filter
          </label>
          <select
            id="symptoms-filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
          >
            <option value="">All symptoms</option>
            {distinctSymptoms.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      {entryError ? (
        <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{entryError}</p>
      ) : null}

      {selectedPhotoUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={() => setSelectedPhotoUrl(null)} role="presentation">
          <button
            type="button"
            className="fixed right-4 top-4 z-[60] text-2xl font-bold text-white"
            onClick={(event) => {
              event.stopPropagation();
              setSelectedPhotoUrl(null);
            }}
            aria-label="Close"
          >
            ×
          </button>
          <div className="flex max-h-full max-w-full items-center justify-center p-4" onClick={(event) => event.stopPropagation()}>
            <img src={selectedPhotoUrl} alt="Symptom attachment" className="max-h-full max-w-full object-contain" />
          </div>
        </div>
      ) : null}

      {isLoading || isFetching ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading symptom journal...
        </section>
      ) : isError ? (
        <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          We could not load symptoms right now.
        </section>
      ) : grouped.length === 0 ? (
        <EmptySymptoms />
      ) : filteredGroups.length === 0 ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 text-sm text-[#5C6D5F] shadow-sm">
          No symptom entries match this filter yet.
        </section>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
          <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left text-sm">
            <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]"><tr><th className="px-5 py-3">Date and time</th><th className="px-4 py-3">Symptom</th><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Notes</th><th className="px-4 py-3">Photo</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-[#E8E0D8]">{filteredGroups.flatMap((group) => group.items).map((entry) => {
              const photoUrl = entry.photoUrl ?? null;
              return <tr key={entry.id} className="align-top hover:bg-[#FDF8F4]"><td className="whitespace-nowrap px-5 py-4 text-[#5C6D5F]">{formatWhen(entry.occurredAt)}</td><td className="px-4 py-4 font-semibold text-[#1A2E22]">{entry.symptom}</td><td className="px-4 py-4"><span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={severityStyle(entry.severity)}>{entry.severity ?? 0}/10</span></td><td className="px-4 py-4 text-[#5C6D5F]">{entry.duration || '-'}</td><td className="max-w-[280px] px-4 py-4 text-[#5C6D5F]">{entry.notes || '-'}</td><td className="px-4 py-4 text-[#5C6D5F]">{photoUrl ? 'Available' : '-'}</td><td className="px-5 py-4"><TableActionsMenu label={`Actions for ${entry.symptom}`} items={[...(photoUrl ? [{ label: 'View photo', onSelect: () => setSelectedPhotoUrl(photoUrl) }] : []), { label: 'Delete', onSelect: () => handleDelete(entry.id), disabled: deleteState.isLoading, destructive: true }]} /></td></tr>;
            })}</tbody>
          </table></div>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredGroups.map((group) => (
            <section key={group.ymd}>
              <h2 className="font-display text-lg text-[#1A2E22]">{group.dateLabel}</h2>
              <ol className="relative mt-4 ml-2 border-l-2 border-[#CFE2D5] pl-6">
                {group.items.map((entry) => {
                  const photoUrl = entry.photoUrl ?? null;
                  return (
                    <li key={entry.id} className="relative pb-6 last:pb-0">
                      <span className="absolute -left-[31px] top-2 size-3 rounded-full border-2 border-white bg-[#7BAE8A] shadow" aria-hidden />
                      <div className="rounded-xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#1A2E22]">{entry.symptom}</p>
                            <p className="mt-1 text-xs text-[#8A9A8D]">{formatWhen(entry.occurredAt)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={severityStyle(entry.severity)}>{entry.severity ?? 0}/10</span>
                            <TableActionsMenu label={`Actions for ${entry.symptom}`} items={[...(photoUrl ? [{ label: 'View photo', onSelect: () => setSelectedPhotoUrl(photoUrl) }] : []), { label: 'Delete', onSelect: () => handleDelete(entry.id), disabled: deleteState.isLoading, destructive: true }]} />
                          </div>
                        </div>
                        {entry.duration ? <p className="mt-2 text-sm text-[#5C6D5F]"><span className="font-medium text-[#2D4A38]">Duration:</span> {entry.duration}</p> : null}
                        {entry.notes ? <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{entry.notes}</p> : null}
                        {photoUrl ? <button type="button" onClick={() => setSelectedPhotoUrl(photoUrl)} className="mt-3 text-sm font-semibold text-[#45785A] hover:underline">View attached photo</button> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
