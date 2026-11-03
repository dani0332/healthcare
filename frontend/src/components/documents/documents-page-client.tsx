'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { EmptyDocuments } from '@/components/empty-states/empty-documents';
import { SkeletonAnnounce, SkeletonList, SkeletonPageHeader, SkeletonStatTiles } from '@/components/shared/skeleton';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { CareDocument, DocumentCategory } from '@/types/documents';
import { DOCUMENT_CATEGORY_LABELS, documentCategoryLabel } from './document-categories';
import { DocumentFileIcon } from './document-file-icon';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { DocumentRowActions } from './document-row-actions';
import { UploadForm } from './upload-form';

type DocumentCategoryFilter = DocumentCategory | 'all';

const DOCUMENT_CATEGORY_OPTIONS: ThemedSelectOption<DocumentCategoryFilter>[] = [
  { value: 'all', label: 'All categories' },
  ...Object.entries(DOCUMENT_CATEGORY_LABELS).map(([value, label]) => ({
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

function totalBytes(documents: CareDocument[]) {
  return documents.reduce((sum, document) => sum + (document.fileSize ?? 0), 0);
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A9A8D]">{label}</p>
      <p className="mt-2 text-[22px] font-bold leading-none text-[#1A2E22]">{value}</p>
    </div>
  );
}

export function DocumentsPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading: isProfilesLoading, isError: isProfilesError } = useGetProfilesQuery();
  const queryProfileId = searchParams.get('profileId');
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategoryFilter>('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  // Held on the page, not inside the upload form. Finishing an upload closes that panel,
  // which unmounted the form and destroyed its own success message in the same tick — so
  // the only confirmation left was a toast in the corner, and it read as nothing having
  // happened at all.
  const [uploadedName, setUploadedName] = useState<string | null>(null);

  useEffect(() => {
    if (!profiles.length) return;

    if (
      queryProfileId &&
      profiles.some((profile) => profile.id === queryProfileId) &&
      queryProfileId !== activeProfileId
    ) {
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
  const { can } = useProfilePermissions(activeProfile?.id);
  const canUpload = can('documents.add');
  const canEdit = can('documents.edit');
  const canDelete = can('documents.delete');

  const {
    data: documents = [],
    isFetching,
    isError,
  } = useGetDocumentsQuery(activeProfile?.id ?? '', { skip: !activeProfile?.id });

  const visibleDocuments = useMemo(
    () => (categoryFilter === 'all' ? documents : documents.filter((document) => document.category === categoryFilter)),
    [categoryFilter, documents],
  );

  const firstName = activeProfile?.fullName?.split(/\s+/)[0] ?? 'Profile';

  const handleSelectProfile = (profileId: string) => {
    dispatch(setActiveProfileId(profileId));
    router.replace(`/documents?profileId=${encodeURIComponent(profileId)}`, { scroll: false });
  };

  if (isProfilesError) {
    return (
      <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
        We could not load the active care profile. Please refresh and try again.
      </p>
    );
  }

  if (isProfilesLoading || !activeProfile) {
    return (
      <div className="space-y-6">
        <SkeletonAnnounce label="Loading documents" />
        <SkeletonPageHeader />
        <SkeletonStatTiles count={3} />
        <SkeletonList count={4} withAvatar={false} />
      </div>
    );
  }

  return (
    <main className="w-full pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">
            Documents
          </h1>
          <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
            Insurance cards, prescriptions, and records, stored privately for this profile
          </p>
        </div>
        {canUpload ? (
          <button
            type="button"
            onClick={() => setUploadOpen((open) => !open)}
            aria-expanded={uploadOpen}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/15"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Upload document
          </button>
        ) : null}
      </header>

      {profiles.length > 1 ? (
        <div className="mt-6 flex flex-wrap gap-2">
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfile.id;
            return (
              <button
                key={profile.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectProfile(profile.id)}
                className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                  isActive
                    ? 'border-[#0B8738] bg-[#0B8738] text-white'
                    : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                }`}
              >
                {profile.fullName}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <StatTile label="Documents" value={String(documents.length)} />
        <StatTile label="Storage used" value={formatFileSize(totalBytes(documents))} />
        <StatTile
          label="Categories"
          value={String(new Set(documents.map((document) => document.category)).size)}
        />
      </div>

      {uploadOpen && canUpload ? (
        <section className="mt-6 rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
          <h2 className="text-lg font-bold text-[#1A2E22]">Upload a document</h2>
          <p className="mt-1 text-sm text-[#789087]">
            Up to 10 MB. PDFs, images, Word documents, and text files are accepted.
          </p>
          <div className="mt-5">
            <UploadForm
              profileId={activeProfile.id}
              onUploaded={(fileName) => {
                setUploadedName(fileName);
                setUploadOpen(false);
              }}
            />
          </div>
        </section>
      ) : null}

      {uploadedName ? (
        <section
          role="status"
          className="mt-6 flex flex-wrap items-start gap-3 rounded-xl border border-[#B8D9C2] bg-[#EBF4EE] px-4 py-4 sm:px-5"
        >
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0B8738] text-white" aria-hidden>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <p className="min-w-0 flex-1 text-sm leading-6 text-[#2D6A4F]">
            <span className="font-semibold">Document uploaded successfully.</span>{' '}
            &ldquo;{uploadedName}&rdquo; is now in the list below.
          </p>
          <button
            type="button"
            onClick={() => setUploadedName(null)}
            aria-label="Dismiss upload confirmation"
            className="shrink-0 rounded-lg px-2 text-lg leading-none text-[#2D6A4F] transition hover:bg-[#DCEEE2]"
          >
            &times;
          </button>
        </section>
      ) : null}

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold leading-tight text-[#1A2E22]">
            {categoryFilter === 'all' ? 'All documents' : documentCategoryLabel(categoryFilter)}
          </h2>
          <ThemedSelect
            ariaLabel="Filter documents by category"
            value={categoryFilter}
            options={DOCUMENT_CATEGORY_OPTIONS}
            onChange={(value) => setCategoryFilter(value as DocumentCategoryFilter)}
            className="min-h-[42px] min-w-[13rem] rounded-lg border-[#DCE8E0] bg-white text-[#1A2E22] hover:bg-[#F6FAF7]"
            menuWidth={300}
          />
        </div>

        <div className="mt-5">
          {isError ? (
            <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
              We could not load documents. Please refresh and try again.
            </p>
          ) : isFetching && !documents.length ? (
            <>
              <SkeletonAnnounce label="Loading documents" />
              <SkeletonList count={4} withAvatar={false} />
            </>
          ) : documents.length === 0 ? (
            <EmptyDocuments
              onUpload={() => setUploadOpen(true)}
              isSelf={activeProfile.isSelf ?? true}
              firstName={firstName}
            />
          ) : visibleDocuments.length === 0 ? (
            <p className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-6 text-center text-sm text-[#5C6D5F]">
              No documents in this category.
            </p>
          ) : (
            /* Cards rather than a table: the actions column was the widest thing in the
               row, and on a phone a 900px-wide table scrolled sideways to reach it. */
            <div className="space-y-3">
              {visibleDocuments.map((document) => (
                <article
                  key={document.id}
                  className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-4 sm:px-5"
                >
                  <div className="flex flex-wrap items-start gap-4">
                    <DocumentFileIcon document={document} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-[#1A2E22]">{document.name}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C6D5F]">
                        <span className="rounded-md border border-[#B8D9C2] bg-[#F1F8F3] px-2 py-0.5 font-semibold text-[#0B8738]">
                          {documentCategoryLabel(document.category)}
                        </span>
                        <span>{formatUploadedAt(document.createdAt)}</span>
                        <span>{formatFileSize(document.fileSize)}</span>
                      </p>
                      {document.description ? (
                        <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{document.description}</p>
                      ) : null}
                    </div>
                    <div className="ml-auto">
                      <DocumentRowActions document={document} canEdit={canEdit} canDelete={canDelete} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
