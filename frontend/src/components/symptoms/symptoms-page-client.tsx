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
import { useProfilePermissions } from '@/lib/use-profile-permissions';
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
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [entryError, setEntryError] = useState<string | null>(null);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);
  const [deleteSymptom, deleteState] = useDeleteSymptomMutation();
  const [getSymptomPhotoUrl, photoUrlState] = useLazyGetSymptomPhotoUrlQuery();

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const { can } = useProfilePermissions(resolvedProfileId);
  const canLogSymptoms = can('symptoms.add');
  const canDeleteSymptoms = can('symptoms.delete');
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
      </header>

      {selectedPhotoUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={() => setSelectedPhotoUrl(null)} role="presentation">
          <button type="button" className="fixed right-4 top-4 z-[60] inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white text-[#1A2E22] shadow-lg transition hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20" onClick={(event) => { event.stopPropagation(); setSelectedPhotoUrl(null); }} aria-label="Close photo" title="Close">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg>
          </button>
          <div className="flex max-h-full max-w-full items-center justify-center p-4" onClick={(event) => event.stopPropagation()}><img src={selectedPhotoUrl} alt="Symptom attachment" className="max-h-full max-w-full object-contain" /></div>
        </div>
      ) : null}

      {resolvedProfileId ? <SymptomsNewLayout profileId={resolvedProfileId} profileName={profileName} symptoms={symptoms} isLoading={isLoading} isFetching={isFetching} isError={isError} filter={filter} onFilterChange={setFilter} onViewPhoto={handleViewPhoto} onDelete={handleDelete} canLog={canLogSymptoms} canDelete={canDeleteSymptoms} photoIsLoading={photoUrlState.isFetching} deleteIsLoading={deleteState.isLoading} entryError={entryError} onExport={() => downloadSymptomReport(profileName, flatRows)} /> : null}
    </main>
  );
}
