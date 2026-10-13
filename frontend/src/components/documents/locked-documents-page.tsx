'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import { lockedDocumentCategories, lockedDocuments, type LockedDocumentCategory, type LockedDocumentStatus } from './locked-documents-data';
import { DocumentCategoryBadge } from './document-category-badge';
import { DocumentStatusBadge } from './document-status-badge';
import { UploadForm } from './upload-form';

const tabs: Array<'All Items' | 'Reports' | 'Prescription' | 'Lab Results' | 'Imaging' | 'Other'> = [
  'All Items',
  'Reports',
  'Prescription',
  'Lab Results',
  'Imaging',
  'Other',
];

type CategoryFilter = 'All Categories' | LockedDocumentCategory;
type StatusFilter = 'All Statuses' | LockedDocumentStatus;
type SortOrder = 'newest' | 'oldest';

const categoryOptions: ThemedSelectOption<CategoryFilter>[] = [
  { value: 'All Categories', label: 'All categories' },
  ...lockedDocumentCategories.map(({ category }) => ({ value: category, label: category })),
];

const statusOptions: ThemedSelectOption<StatusFilter>[] = [
  { value: 'All Statuses', label: 'All statuses' },
  ...(['Normal', 'Active', 'Upcoming', 'Completed'] as const).map((status) => ({ value: status, label: status })),
];

const sortOptions: ThemedSelectOption<SortOrder>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];

function FileIcon({ type }: { type: string }) {
  const icon = type === 'pdf' ? '/images/dashboard/pdf.svg' : type === 'doc' ? '/images/dashboard/doc.svg' : type === 'image' ? '/images/dashboard/jpg.svg' : null;
  const text = type === 'calendar' ? '▣' : null;
  const cls = type === 'pdf' ? 'bg-[#FBEDEF]' : type === 'doc' ? 'bg-[#E9F1FF]' : type === 'calendar' ? 'bg-[#EEE7FF] text-[#4E22D8]' : 'bg-[#FFF0E1]';

  return <span className={`flex h-8 w-8 items-center justify-center rounded-md text-[9px] font-bold ${cls}`} aria-hidden>{icon ? <Image src={icon} alt="" width={18} height={18} /> : text}</span>;
}

function parseDocumentDate(value: string) {
  const timestamp = new Date(value.replace('\n', ' ')).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export function LockedDocumentsPage() {
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [] } = useGetProfilesQuery();
  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null,
    [activeProfileId, profiles],
  );
  const [tab, setTab] = useState<(typeof tabs)[number]>('All Items');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All Categories');
  const [status, setStatus] = useState<StatusFilter>('All Statuses');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const pageSize = 10;

  const filtered = useMemo(() => {
    const matching = lockedDocuments.filter((item) =>
      (tab === 'All Items' || (tab === 'Reports' ? item.type === 'Report' : item.category === tab)) &&
      (category === 'All Categories' || item.category === category) &&
      (status === 'All Statuses' || item.status === status) &&
      [item.name, item.provider, item.type].join(' ').toLowerCase().includes(query.toLowerCase()),
    );

    return [...matching].sort((left, right) => {
      const difference = parseDocumentDate(left.date) - parseDocumentDate(right.date);
      return sortOrder === 'newest' ? -difference : difference;
    });
  }, [tab, category, status, query, sortOrder]);

  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const hasActiveFilters = Boolean(query || tab !== 'All Items' || category !== 'All Categories' || status !== 'All Statuses' || sortOrder !== 'newest');

  const clear = () => {
    setTab('All Items');
    setQuery('');
    setCategory('All Categories');
    setStatus('All Statuses');
    setSortOrder('newest');
    setPage(1);
  };

  return (
    <section className="w-full pb-12" aria-labelledby="locked-documents-title">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <h1 id="locked-documents-title" className="text-[36px] font-semibold leading-none tracking-[-0.02em] text-[#1A2E22]">Documents and Reports</h1>
          <p className="mt-2 text-lg text-[#789087]">View and manage all health documents and reports in one place</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setUploadOpen(true)} className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#108135] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B722F] focus:outline-none focus:ring-2 focus:ring-[#108135]/25 focus:ring-offset-2"><span aria-hidden className="text-lg leading-none">↥</span> Upload Document</button>
        </div>
      </header>

      <section className="mt-7 w-full rounded-2xl border border-[#DCE8E0] bg-white p-4 sm:p-6">
        <div className="flex overflow-x-auto border-b border-[#E7ECE9]">
          {tabs.map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => { setTab(item); setPage(1); }}
              className={`shrink-0 border-b-2 px-4 pb-4 text-sm transition ${tab === item ? 'border-[#108135] font-semibold text-[#108135]' : 'border-transparent text-[#1A2E22] hover:text-[#315C42]'}`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <label className="flex h-11 min-w-[260px] flex-1 items-center gap-3 rounded-lg border border-[#DCE8E0] bg-white px-4 text-[#108135] transition focus-within:border-[#108135] focus-within:ring-2 focus-within:ring-[#108135]/15">
            <span aria-hidden>⌕</span>
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} className="min-w-0 flex-1 text-sm text-[#1A2E22] outline-none placeholder:text-[#789087]" placeholder="Search documents and reports..." />
          </label>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#789087]">Filters</span>
            <ThemedSelect ariaLabel="Filter documents by category" value={category} options={categoryOptions} onChange={(value) => { setCategory(value); setPage(1); }} className="min-h-[42px] min-w-[11rem] rounded-lg border-[#B8D9C2] bg-white text-[#315C42] hover:bg-[#F1F8F3]" menuWidth={260} chevronVariant="card" />
            <ThemedSelect ariaLabel="Filter documents by status" value={status} options={statusOptions} onChange={(value) => { setStatus(value); setPage(1); }} className="min-h-[42px] min-w-[10rem] rounded-lg border-[#B8D9C2] bg-white text-[#315C42] hover:bg-[#F1F8F3]" menuWidth={190} chevronVariant="card" />
            <ThemedSelect ariaLabel="Sort documents" value={sortOrder} options={sortOptions} onChange={(value) => { setSortOrder(value); setPage(1); }} className="min-h-[42px] min-w-[10rem] rounded-lg border-[#B8D9C2] bg-white text-[#315C42] hover:bg-[#F1F8F3]" menuWidth={170} chevronVariant="card" />
            {hasActiveFilters ? <button type="button" onClick={clear} className="h-[42px] rounded-lg border border-[#DCE8E0] px-3 text-sm font-semibold text-[#315C42] transition hover:bg-[#F1F8F3]">Clear</button> : null}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[#DCE8E0]">
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead className="border-b border-[#DCE8E0] bg-[#F1F8F3] text-[#1A2E22]"><tr>{['Name', 'Category', 'Date', 'Provider / Source', 'Type', 'Status', 'Action'].map((heading) => <th key={heading} className="px-4 py-4 font-semibold uppercase tracking-[0.06em]">{heading}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#E7ECE9]">
              {pageItems.map((item) => (
                <tr key={item.id} className="hover:bg-[#FBFDFC]">
                  <td className="px-4 py-5"><div className="flex items-center gap-3"><FileIcon type={item.file} /><span className="font-semibold text-[#1A2E22]">{item.name}</span></div></td>
                  <td className="px-4 py-5"><DocumentCategoryBadge category={item.category} /></td>
                  <td className="whitespace-pre-line px-4 py-5 text-[#5C6D5F]">{item.date}</td>
                  <td className="px-4 py-5 text-[#5C6D5F]">{item.provider}</td>
                  <td className="px-4 py-5 text-[#5C6D5F]">{item.type}</td>
                  <td className="px-4 py-5"><DocumentStatusBadge status={item.status} /></td>
                  <td className="px-4 py-5">
                    <button
                      type="button"
                      aria-label={`Download ${item.name}`}
                      title={`Download ${item.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#315C42] transition hover:border-[#B8D9C2] hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20"
                    >
                      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M10 3v9m0 0 3.25-3.25M10 12 6.75 8.75M4 15.5v1h12v-1" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-col gap-3 text-sm text-[#789087] sm:flex-row sm:items-center sm:justify-between">
          <span>Showing {filtered.length ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filtered.length)} of {filtered.length || 0} items</span>
          <div className="flex gap-2">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="h-8 w-8 rounded-md border border-[#DCE8E0] disabled:opacity-40">‹</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => <button type="button" key={number} onClick={() => setPage(number)} className={`h-8 w-8 rounded-md border ${page === number ? 'border-[#108135] bg-[#EBF4EE] font-semibold text-[#108135]' : 'border-[#DCE8E0] text-[#5C6D5F]'}`}>{number}</button>)}
            <button type="button" disabled={page === totalPages} onClick={() => setPage(page + 1)} className="h-8 w-8 rounded-md border border-[#DCE8E0] disabled:opacity-40">›</button>
          </div>
        </div>
      </section>

      {uploadOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/45 px-4 py-6 sm:py-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="documents-upload-dialog-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setUploadOpen(false);
          }}
        >
          <div className="max-h-[calc(100vh-3rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_20px_55px_rgba(26,46,34,0.22)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#315C42]">Documents</p>
                <h2 id="documents-upload-dialog-title" className="mt-1 text-2xl font-semibold text-[#1A2E22]">Upload document</h2>
                <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">Add a new file to this profile&apos;s document vault.</p>
              </div>
              <button
                type="button"
                aria-label="Close upload dialog"
                onClick={() => setUploadOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {activeProfile ? (
              <div className="mt-6">
                <UploadForm profileId={activeProfile.id} idPrefix="modal-doc" />
              </div>
            ) : (
              <p className="mt-6 rounded-xl border border-[#F0C8C1] bg-[#FDF4F2] px-4 py-3 text-sm text-[#7A3D32]">We could not load the active care profile.</p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
