'use client';

import Link from 'next/link';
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
import { profileRoutes } from '@/lib/routes';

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
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();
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
    () => profiles.find((profile) => profile.id === activeProfileId) ?? null,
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

  if (isProfilesLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading profiles...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">
          No profile selected yet
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">
          Create a care profile first so documents can be stored against the right person.
        </p>
        <Link
          href={profileRoutes.create}
          className="mt-5 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Document vault
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Store insurance cards, prescriptions, and records in one secure place for the right care profile.
        </p>

        {profiles.length > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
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
      </section>

      <section className="rounded-[1.75rem] border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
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
            <div className="mt-6 space-y-10">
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
          )}
        </div>
      </section>
    </main>
  );
}
