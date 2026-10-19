'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { EmptyDocuments } from '@/components/empty-states/empty-documents';
import { DocumentRowActions } from './document-row-actions';
import { UploadForm } from './upload-form';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { CareDocument, DocumentCategory } from '@/types/documents';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';

const CATEGORY_TO_GROUP: Record<DocumentCategory, string> = {
  general: 'General',
  insurance: 'Insurance',
  prescription: 'Prescriptions',
  legal: 'Legal',
  'advanced-directive': 'Advanced Directive',
  dnr: 'Do-Not-Resuscitate (DNR)',
  'healthcare-poa': 'Healthcare Power of Attorney (POA)',
  'polst-molst': 'Orders for Life-Sustaining Treatment (POLST/MOLST)',
  'medical-record': 'Medical Records',
  'glasses-rx': 'Glasses Rx',
  other: 'Other',
};

type DocumentCategoryFilter = DocumentCategory | 'all';

const DOCUMENT_CATEGORY_OPTIONS: ThemedSelectOption<DocumentCategoryFilter>[] = [
  { value: 'all', label: 'All categories' },
  ...Object.entries(CATEGORY_TO_GROUP).map(([value, label]) => ({
    value: value as DocumentCategory,
    label,
  })),
];

function formatFileSize(bytes: number | null) {
  if (bytes == null || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 10 ? kb.toFixed(0) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

function formatUploadedAt(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function isPdf(fileType: string | null, name: string) {
  const normalizedType = (fileType ?? '').toLowerCase();
  if (normalizedType.includes('pdf')) return true;
  return name.toLowerCase().endsWith('.pdf');
}

function isImage(fileType: string | null, name: string) {
  const normalizedType = (fileType ?? '').toLowerCase();
  return normalizedType.startsWith('image/') || /\.(jpe?g|png|gif|webp)$/i.test(name);
}

function isWordDocument(fileType: string | null, name: string) {
  const normalizedType = (fileType ?? '').toLowerCase();
  return normalizedType.includes('msword') || normalizedType.includes('wordprocessingml') || /\.docx?$/i.test(name);
}

function isCsv(fileType: string | null, name: string) {
  const normalizedType = (fileType ?? '').toLowerCase();
  return normalizedType.includes('csv') || /\.csv$/i.test(name);
}

function isTextDocument(fileType: string | null, name: string) {
  const normalizedType = (fileType ?? '').toLowerCase();
  return normalizedType.startsWith('text/') || /\.txt$/i.test(name);
}

function FileIcon({ document }: { document: CareDocument }) {
  const pdf = isPdf(document.fileType, document.name);
  const image = !pdf && isImage(document.fileType, document.name);
  const wordDocument = !pdf && !image && isWordDocument(document.fileType, document.name);
  const csv = !pdf && !image && !wordDocument && isCsv(document.fileType, document.name);
  const textDocument = !pdf && !image && !wordDocument && !csv && isTextDocument(document.fileType, document.name);
  const icon = pdf
    ? '/images/dashboard/pdf.svg'
    : image
      ? '/images/dashboard/jpg.svg'
      : wordDocument
        ? '/images/dashboard/doc.svg'
        : csv
          ? '/images/dashboard/csv.svg'
          : textDocument
            ? '/images/dashboard/txt.svg'
            : '/images/dashboard/documents.svg';

  return (
    <span
      className={`flex size-11 shrink-0 items-center justify-center rounded-lg border ${
        pdf
          ? 'border-[#c45c4a]/30 bg-[#fdf4f2]'
          : image
            ? 'border-[#3B6B4E]/40 bg-[#3B6B4E]/12'
            : csv
              ? 'border-[#1E8B78]/35 bg-[#1E8B78]/10'
              : textDocument
                ? 'border-[#3B6B4E]/30 bg-[#3B6B4E]/8'
                : 'border-[#3B6B4E]/30 bg-[#3B6B4E]/8'
      }`}
      aria-hidden
    ><Image src={icon} alt="" width={18} height={18} /></span>
  );
}

function groupForCategory(category: DocumentCategory) {
  return CATEGORY_TO_GROUP[category] ?? 'Other';
}

export function DocumentsPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading: isProfilesLoading, isError: isProfilesError } = useGetProfilesQuery();
  const queryProfileId = searchParams.get('profileId');
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategoryFilter>('all');

  useEffect(() => {
    if (!profiles.length) {
      return;
    }

    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId) && queryProfileId !== activeProfileId) {
      dispatch(setActiveProfileId(queryProfileId));
      return;
    }

    if (!activeProfileId && profiles[0]) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null,
    [activeProfileId, profiles],
  );

  const { data: documents = [], isFetching, isError } = useGetDocumentsQuery(activeProfile?.id ?? '', {
    skip: !activeProfile?.id,
  });

  const visibleDocuments = useMemo(
    () => categoryFilter === 'all' ? documents : documents.filter((document) => document.category === categoryFilter),
    [categoryFilter, documents],
  );
  const firstName = activeProfile?.fullName?.split(/\s+/)[0] ?? 'Profile';

  const handleSelectProfile = (profileId: string) => {
    dispatch(setActiveProfileId(profileId));
    router.replace(`/documents?profileId=${encodeURIComponent(profileId)}`, { scroll: false });
  };

  if (isProfilesLoading || (!isProfilesError && !activeProfile)) {
    return (
      <section className="mx-auto w-full max-w-3xl rounded-2xl border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-sm">
        Preparing your care profile...
      </section>
    );
  }

  if (isProfilesError) {
    return (
      <section className="mx-auto w-full max-w-3xl rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] p-6 text-sm text-[#7a3d32] shadow-sm">
        We could not load the active care profile. Please refresh and try again.
      </section>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 pb-12">
      <header>
        <h1 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">Your Documents</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
          Store insurance cards, prescriptions, and other records securely. Downloads use a short-lived private link - file paths are never shown on this page.
        </p>

        {profiles.length > 1 ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfile?.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile.id)}
                  className={[
                    'rounded-full border px-4 py-2 text-sm font-semibold transition',
                    isActive
                      ? 'border-[#3B6B4E] bg-[#EBF4EE] text-[#2d6a4f]'
                      : 'border-[#e8e0d8] bg-white text-[#5c6d5f] hover:bg-[#faf7f3]',
                  ].join(' ')}
                >
                  {profile.fullName}
                </button>
              );
            })}
          </div>
        ) : null}
      </header>

      <section className="rounded-2xl border border-[#3B6B4E]/25 bg-linear-to-br from-white to-[#3B6B4E]/[0.06] p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          <a
            href={activeProfile ? `/documents?profileId=${encodeURIComponent(activeProfile.id)}#upload` : '#upload'}
            className="inline-flex items-center justify-center rounded-lg bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#315C42]"
          >
            Upload document
          </a>
        </div>

        <div id="upload" className="scroll-mt-8 rounded-xl border border-[#3B6B4E]/20 bg-white/90 p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-[#1a2e22]">Upload</h3>
          <p className="mt-1 text-sm text-[#5c6d5f]">Add a new file to this profile&apos;s vault.</p>
          {activeProfile ? (
            <div className="mt-5">
              <UploadForm profileId={activeProfile.id} />
            </div>
          ) : null}
        </div>

        <div className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-[#1a2e22]">Your documents</h3>
            <ThemedSelect
              ariaLabel="Filter documents by category"
              value={categoryFilter}
              options={DOCUMENT_CATEGORY_OPTIONS}
              onChange={(value) => setCategoryFilter(value as DocumentCategoryFilter)}
              className="min-h-[42px] min-w-[13rem] rounded-lg border-[#3B6B4E]/40 bg-white text-[#2D4A38] hover:bg-[#F6FAF7]"
              menuWidth={260}
            />
          </div>
          {isError ? (
            <p className="mt-4 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
              We could not load documents. Please refresh and try again.
            </p>
          ) : isFetching ? (
            <p className="mt-4 text-sm text-[#5c6d5f]">Loading documents...</p>
          ) : documents.length === 0 ? (
            <EmptyDocuments
              scrollToUpload={activeProfile ? `/documents?profileId=${encodeURIComponent(activeProfile.id)}#upload` : '#upload'}
              isSelf={activeProfile?.isSelf ?? true}
              firstName={firstName}
            />
          ) : visibleDocuments.length === 0 ? (
            <p className="mt-4 rounded-xl border border-[#E8E0D8] bg-white px-4 py-6 text-center text-sm text-[#5C6D5F]">
              No documents found in this category.
            </p>
          ) : (
            <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]"><tr><th className="px-5 py-3">Document</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Uploaded</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Description</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#E8E0D8]">{visibleDocuments.map((document) => <tr key={document.id} className="align-top hover:bg-[#FDF8F4]">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><FileIcon document={document} /><span className="font-semibold text-[#1A2E22]">{document.name}</span></div></td><td className="px-4 py-4"><span className="rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/12 px-2.5 py-1 text-xs font-semibold text-[#8B4A24]">{groupForCategory(document.category)}</span></td><td className="whitespace-nowrap px-4 py-4 text-[#5C6D5F]">{formatUploadedAt(document.createdAt)}</td><td className="px-4 py-4 text-[#5C6D5F]">{formatFileSize(document.fileSize)}</td><td className="max-w-[260px] px-4 py-4 text-[#5C6D5F]">{document.description || '-'}</td><td className="px-5 py-4"><DocumentRowActions documentId={document.id} /></td>
                  </tr>)}</tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
