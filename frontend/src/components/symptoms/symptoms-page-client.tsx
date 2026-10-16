'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { EmptySymptoms } from '@/components/empty-states/empty-symptoms';
import { getApiErrorMessage } from '@/lib/api-client';
import { escapePrintableHtml, openPrintablePdf } from '@/lib/pdf-export';
import { profileRoutes, reportRoutes } from '@/lib/routes';
import { useAppSelector } from '@/store/hooks';
import { useDeleteSymptomMutation, useGetSymptomsQuery, useLazyGetSymptomPhotoUrlQuery } from '@/store/api/symptomsApi';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';
import type { SymptomEntry } from '@/types/symptoms';
import { SymptomForm } from './symptom-form';
import { SymptomsNewLayout } from './symptoms-new-layout';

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

function downloadSymptomReport(profileName: string, rows: SymptomEntry[]) {
  const body = rows
    .map(
      (row) =>
        `<tr><td>${escapePrintableHtml(formatWhen(row.occurredAt))}</td><td>${escapePrintableHtml(row.symptom)}</td><td>${escapePrintableHtml(row.severity)}</td><td>${escapePrintableHtml(row.duration)}</td><td>${escapePrintableHtml(row.notes)}</td></tr>`,
    )
    .join('');

  const generatedAt = new Date().toLocaleString();
  openPrintablePdf({
    title: 'Symptom doctor visit report',
    heading: `${profileName} - symptom journal`,
    meta: `Generated ${generatedAt}`,
    bodyHtml: `<p class="notice">For reference only. Consult your doctor for medical advice.</p><table><thead><tr><th>When</th><th>Symptom</th><th>Severity</th><th>Duration</th><th>Notes</th></tr></thead><tbody>${body}</tbody></table>`,
  });
}

export function SymptomsPageClient() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const [filter, setFilter] = useState('');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [layoutMode, setLayoutMode] = useState<'new' | 'old'>('new');
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);
  const [deleteSymptom, deleteState] = useDeleteSymptomMutation();
  const [getSymptomPhotoUrl, photoUrlState] = useLazyGetSymptomPhotoUrlQuery();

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
    const handlePointerDown = (event: MouseEvent) => {
      if (!filterMenuRef.current?.contains(event.target as Node)) {
        setFilterMenuOpen(false);
      }
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedPhotoUrl(null);
        setFilterMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeydown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeydown);
    };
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
  const filterLabel = filter || 'All symptoms';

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

  async function handleViewPhoto(symptomId: string) {
    setEntryError(null);

    try {
      const result = await getSymptomPhotoUrl(symptomId).unwrap();
      setSelectedPhotoUrl(result.url);
    } catch (error) {
      setEntryError(getApiErrorMessage(error, 'Could not open the symptom photo.'));
    }
  }

  if (!isProfilesLoading && (profiles?.length ?? 0) === 0) {
    return (
      <main className="space-y-6">
        <header className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">Symptoms</h1>
          <p className="text-sm leading-7 text-[#5C6D5F]">Create a care profile to start logging symptoms.</p>
        </header>
        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
          <div className="rounded-xl border border-dashed border-[#DCE8E0] bg-[#F1F8F3] p-5 sm:p-6">
            <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">Create a care profile first</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Symptoms are attached to care profiles, not directly to the account. Create a profile first, then return here to start logging patterns.
          </p>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0B722F]">
            Create care profile
          </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">Symptoms</h1>
          <p className="text-sm leading-7 text-[#789087]">Manage your account, preferences, and security.</p>
        </div>
        <div className="inline-flex rounded-lg border border-[#DCE8E0] bg-white p-1" role="tablist" aria-label="Symptoms layout">
          <button type="button" role="tab" aria-selected={layoutMode === 'new'} onClick={() => setLayoutMode('new')} className={`rounded-md px-3 py-2 text-xs font-semibold transition ${layoutMode === 'new' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:bg-[#F1F8F3] hover:text-[#1A2E22]'}`}>New layout</button>
          <button type="button" role="tab" aria-selected={layoutMode === 'old'} onClick={() => setLayoutMode('old')} className={`rounded-md px-3 py-2 text-xs font-semibold transition ${layoutMode === 'old' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:bg-[#F1F8F3] hover:text-[#1A2E22]'}`}>Old layout</button>
        </div>
      </header>

      {selectedPhotoUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={() => setSelectedPhotoUrl(null)} role="presentation">
          <button type="button" className="fixed right-4 top-4 z-[60] inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white text-[#1A2E22] shadow-lg transition hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20" onClick={(event) => { event.stopPropagation(); setSelectedPhotoUrl(null); }} aria-label="Close photo" title="Close">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg>
          </button>
          <div className="flex max-h-full max-w-full items-center justify-center p-4" onClick={(event) => event.stopPropagation()}><img src={selectedPhotoUrl} alt="Symptom attachment" className="max-h-full max-w-full object-contain" /></div>
        </div>
      ) : null}

      {layoutMode === 'new' ? (
        resolvedProfileId ? <SymptomsNewLayout profileId={resolvedProfileId} profileName={profileName} symptoms={symptoms} isLoading={isLoading} isFetching={isFetching} isError={isError} filter={filter} onFilterChange={setFilter} onViewPhoto={handleViewPhoto} onDelete={handleDelete} photoIsLoading={photoUrlState.isFetching} deleteIsLoading={deleteState.isLoading} entryError={entryError} reportHref={`${reportRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} onExport={() => downloadSymptomReport(profileName, flatRows)} /> : null
      ) : (
        <>
      {resolvedProfileId ? <SymptomForm profileId={resolvedProfileId} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8E0] bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${reportRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId ?? '')}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#108135] bg-white px-4 py-3 text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]"
          >
            Generate report (all health)
          </Link>
          <button
            type="button"
            onClick={() => downloadSymptomReport(profileName, flatRows)}
            disabled={flatRows.length === 0}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Export doctor visit PDF
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-[#DCE8E0] bg-[#F1F8F3] p-1" aria-label="Symptom log view">
            <button type="button" onClick={() => setViewMode('table')} className={`rounded-md px-3 py-2 text-xs font-semibold transition ${viewMode === 'table' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:text-[#1A2E22]'}`}>Table</button>
            <button type="button" onClick={() => setViewMode('timeline')} className={`rounded-md px-3 py-2 text-xs font-semibold transition ${viewMode === 'timeline' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:text-[#1A2E22]'}`}>Timeline</button>
          </div>
          <span className="text-sm font-medium text-[#2d4a38]">
            Filter
          </span>
          <div ref={filterMenuRef} className="relative">
            <button
              id="symptoms-filter"
              type="button"
              aria-haspopup="listbox"
              aria-expanded={filterMenuOpen}
              onClick={() => setFilterMenuOpen((open) => !open)}
              className="inline-flex min-w-[190px] items-center justify-between gap-3 rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 text-sm font-semibold text-[#1A2E22] outline-none transition hover:border-[#108135] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            >
              <span className="max-w-[220px] truncate">{filterLabel}</span>
              <svg className={`h-4 w-4 shrink-0 transition-transform ${filterMenuOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" aria-hidden>
                <path d="M5 7.5 10 12.5 15 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {filterMenuOpen ? (
              <div
                role="listbox"
                aria-labelledby="symptoms-filter"
                className="absolute right-0 z-30 mt-2 max-h-72 w-[260px] overflow-y-auto rounded-xl border border-[#DCE8E0] bg-white p-2 text-sm shadow-[0_16px_36px_rgba(26,46,34,0.14)]"
              >
                {['', ...distinctSymptoms].map((item) => {
                  const selected = item === filter;
                  const label = item || 'All symptoms';
                  return (
                    <button
                      key={label}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setFilter(item);
                        setFilterMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left font-medium transition ${
                        selected ? 'bg-[#F1F8F3] text-[#1A2E22]' : 'text-[#5C6D5F] hover:bg-[#F7FBF8] hover:text-[#1A2E22]'
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      {selected ? (
                        <svg className="h-4 w-4 shrink-0 text-[#108135]" viewBox="0 0 20 20" fill="none" aria-hidden>
                          <path d="m4.5 10.5 3.25 3.25L15.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {entryError ? (
        <p className="rounded-xl border border-[#E4B4AD] bg-[#FDF4F2] px-3 py-3 text-sm text-[#7A3D32]">{entryError}</p>
      ) : null}

      {isLoading || isFetching ? (
        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 text-sm text-[#5C6D5F]">
          Loading symptom journal...
        </section>
      ) : isError ? (
        <section className="rounded-2xl border border-[#E4B4AD] bg-[#FDF4F2] p-6 text-sm text-[#7A3D32]">
          We could not load symptoms right now.
        </section>
      ) : grouped.length === 0 ? (
        <EmptySymptoms />
      ) : filteredGroups.length === 0 ? (
        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 text-sm text-[#5C6D5F]">
          No symptom entries match this filter yet.
        </section>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-2xl border border-[#DCE8E0] bg-white">
          <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left text-sm">
            <thead className="border-b border-[#DCE8E0] bg-[#F1F8F3] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]"><tr><th className="px-5 py-3">Date and time</th><th className="px-4 py-3">Symptom</th><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Notes</th><th className="px-4 py-3">Photo</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-[#DCE8E0]">{filteredGroups.flatMap((group) => group.items).map((entry) => {
              const photoUrl = entry.photoUrl ?? null;
              return <tr key={entry.id} className="align-top transition hover:bg-[#F7FBF8]"><td className="whitespace-nowrap px-5 py-4 text-[#5C6D5F]">{formatWhen(entry.occurredAt)}</td><td className="px-4 py-4 font-semibold text-[#1A2E22]">{entry.symptom}</td><td className="px-4 py-4"><span className="rounded-md px-3 py-1 text-xs font-bold text-white" style={severityStyle(entry.severity)}>{entry.severity ?? 0}/10</span></td><td className="px-4 py-4 text-[#5C6D5F]">{entry.duration || '-'}</td><td className="max-w-[280px] px-4 py-4 text-[#5C6D5F]">{entry.notes || '-'}</td><td className="px-4 py-4 text-[#5C6D5F]">{photoUrl ? 'Available' : '-'}</td><td className="px-5 py-4"><TableActionsMenu label={`Actions for ${entry.symptom}`} items={[...(photoUrl ? [{ label: 'View photo', onSelect: () => handleViewPhoto(entry.id), disabled: photoUrlState.isFetching }] : []), { label: 'Delete', onSelect: () => handleDelete(entry.id), disabled: deleteState.isLoading, destructive: true }]} /></td></tr>;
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
                      <span className="absolute -left-[31px] top-2 size-3 rounded-full border-2 border-white bg-[#108135] shadow" aria-hidden />
                      <div className="rounded-xl border border-[#DCE8E0] bg-white px-5 py-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#1A2E22]">{entry.symptom}</p>
                            <p className="mt-1 text-xs text-[#789087]">{formatWhen(entry.occurredAt)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md px-3 py-1 text-xs font-bold text-white" style={severityStyle(entry.severity)}>{entry.severity ?? 0}/10</span>
                            <TableActionsMenu label={`Actions for ${entry.symptom}`} items={[...(photoUrl ? [{ label: 'View photo', onSelect: () => handleViewPhoto(entry.id), disabled: photoUrlState.isFetching }] : []), { label: 'Delete', onSelect: () => handleDelete(entry.id), disabled: deleteState.isLoading, destructive: true }]} />
                          </div>
                        </div>
                        {entry.duration ? <p className="mt-2 text-sm text-[#5C6D5F]"><span className="font-medium text-[#2D4A38]">Duration:</span> {entry.duration}</p> : null}
                        {entry.notes ? <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{entry.notes}</p> : null}
                        {photoUrl ? <button type="button" onClick={() => handleViewPhoto(entry.id)} disabled={photoUrlState.isFetching} className="mt-3 text-sm font-semibold text-[#108135] hover:underline disabled:opacity-60">View attached photo</button> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
        </>
      )}
    </main>
  );
}
