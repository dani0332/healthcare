'use client';

import { useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { EmptyDocuments } from '@/components/empty-states/empty-documents';
import { DocumentRowActions } from './document-row-actions';
import { UploadForm } from './upload-form';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { CareDocument, DocumentCategory } from '@/types/documents';

const CATEGORY_TO_GROUP: Record<DocumentCategory, string> = {
  general: 'General',
  insurance: 'Insurance',
  prescription: 'Prescriptions',
  legal: 'Legal',
  'medical-record': 'Medical Records',
  'glasses-rx': 'Glasses Rx',
  other: 'Other',
};

const GROUP_ORDER = ['General', 'Insurance', 'Prescriptions', 'Legal', 'Medical Records', 'Glasses Rx', 'Other'];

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

function isImage(fileType: string | null) {
  const normalizedType = (fileType ?? '').toLowerCase();
  return normalizedType.startsWith('image/');
}

function FileIcon({ document }: { document: CareDocument }) {
  const pdf = isPdf(document.fileType, document.name);
  const image = !pdf && isImage(document.fileType);

  if (pdf) {
    return (
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] text-xs font-bold text-[#9b4336]"
        aria-hidden
      >
        PDF
      </span>
    );
  }

  if (image) {
    return (
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#7BAE8A]/40 bg-[#7BAE8A]/12 text-xs font-bold text-[#45785A]"
        aria-hidden
      >
        IMG
      </span>
    );
  }

  return (
    <span
      className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#7BAE8A]/30 bg-[#7BAE8A]/8 text-xs font-bold text-[#5c6d5f]"
      aria-hidden
    >
      FILE
    </span>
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

  const grouped = useMemo(() => {
    const groups = new Map<string, CareDocument[]>();
    for (const document of documents) {
      const groupName = groupForCategory(document.category);
      const items = groups.get(groupName) ?? [];
      items.push(document);
      groups.set(groupName, items);
    }
    return groups;
  }, [documents]);

  const orderedGroups = GROUP_ORDER.filter((groupName) => (grouped.get(groupName)?.length ?? 0) > 0);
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
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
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
                      ? 'border-[#7BAE8A] bg-[#EBF4EE] text-[#2d6a4f]'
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

      <section className="rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          <a
            href={activeProfile ? `/documents?profileId=${encodeURIComponent(activeProfile.id)}#upload` : '#upload'}
            className="inline-flex items-center justify-center rounded-lg bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
          >
            Upload document
          </a>
        </div>

        <div id="upload" className="scroll-mt-8 rounded-xl border border-[#7BAE8A]/20 bg-white/90 p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-[#1a2e22]">Upload</h3>
          <p className="mt-1 text-sm text-[#5c6d5f]">Add a new file to this profile&apos;s vault.</p>
          {activeProfile ? (
            <div className="mt-5">
              <UploadForm profileId={activeProfile.id} />
            </div>
          ) : null}
        </div>

        <div className="mt-10">
          <h3 className="text-lg font-semibold text-[#1a2e22]">Your documents</h3>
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
          ) : (
            <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]"><tr><th className="px-5 py-3">Document</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Uploaded</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Description</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#E8E0D8]">{documents.map((document) => <tr key={document.id} className="align-top hover:bg-[#FDF8F4]">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><FileIcon document={document} /><span className="font-semibold text-[#1A2E22]">{document.name}</span></div></td><td className="px-4 py-4"><span className="rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/12 px-2.5 py-1 text-xs font-semibold text-[#8B4A24]">{groupForCategory(document.category)}</span></td><td className="whitespace-nowrap px-4 py-4 text-[#5C6D5F]">{formatUploadedAt(document.createdAt)}</td><td className="px-4 py-4 text-[#5C6D5F]">{formatFileSize(document.fileSize)}</td><td className="max-w-[260px] px-4 py-4 text-[#5C6D5F]">{document.description || '-'}</td><td className="px-5 py-4"><DocumentRowActions documentId={document.id} profileId={document.profileId} /></td>
                  </tr>)}</tbody>
                </table>
              </div>
              <div className="hidden">
              {orderedGroups.map((groupName) => {
                const items = grouped.get(groupName) ?? [];
                return (
                  <section key={groupName}>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">{groupName}</h4>
                    <ul className="mt-3 space-y-3">
                      {items.map((document) => (
                        <li
                          key={document.id}
                          className="rounded-xl border border-[#7BAE8A]/20 bg-white px-4 py-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-start gap-4">
                            <FileIcon document={document} />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#1a2e22]">{document.name}</p>
                              {document.description?.trim() ? (
                                <p className="mt-1 text-sm text-[#5c6d5f]">{document.description}</p>
                              ) : null}
                              <div className="mt-2 flex flex-wrap gap-2 text-xs text-[#5c6d5f]">
                                <span>{formatUploadedAt(document.createdAt)}</span>
                                <span aria-hidden>·</span>
                                <span>{formatFileSize(document.fileSize)}</span>
                              </div>
                              <span className="mt-2 inline-block rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/12 px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">
                                {groupForCategory(document.category)}
                              </span>
                            </div>
                            <DocumentRowActions documentId={document.id} profileId={document.profileId} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
