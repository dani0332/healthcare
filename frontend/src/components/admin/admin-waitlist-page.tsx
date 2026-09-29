'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { API_BASE_URL, getApiErrorMessage } from '@/lib/api-client';
import {
  useDeleteWaitlistEntryMutation,
  useGetWaitlistQuery,
  useUpdateWaitlistEntryMutation,
} from '@/store/api/waitlistAdminApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import {
  WAITLIST_STATUS_LABELS,
  WAITLIST_STATUSES,
  type WaitlistEntry,
  type WaitlistStatus,
} from '@/types/waitlist-admin';
import { AdminShell } from './admin-shell';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminChevron,
} from './admin-ui';

const PAGE_SIZE = 25;

const STATUS_CHIP: Record<WaitlistStatus, string> = {
  pending: 'bg-[#F3EEE8] text-[#5C6D5F]',
  invited: 'bg-[#FEF7E8] text-[#9b6a18] border border-[#E8B86D]/40',
  converted: 'bg-[#EBF4EE] text-[#315C42]',
  declined: 'bg-[#fdf4f2] text-[#9b4336] border border-[#c45c4a]/30',
};

function formatDateTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "3 days ago" reads faster than a timestamp when the question is "how long have they waited". */
function relativeDays(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? 'a month ago' : `${months} months ago`;
}

function StatCard({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className={`${ADMIN_CARD_CLASS} p-4`}>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{label}</p>
      <p className="mt-1.5 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-xs text-[#8A9A8D]">{hint}</p> : null}
    </div>
  );
}

function WaitlistRow({ entry, canManage }: { entry: WaitlistEntry; canManage: boolean }) {
  const [updateEntry, updateState] = useUpdateWaitlistEntryMutation();
  const [deleteEntry] = useDeleteWaitlistEntryMutation();

  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState(entry.notes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const changeStatus = async (status: WaitlistStatus) => {
    try {
      await updateEntry({ id: entry.id, status }).unwrap();
      toast.success(`Moved to ${WAITLIST_STATUS_LABELS[status]}.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update this entry.'));
    }
  };

  const saveNotes = async () => {
    try {
      await updateEntry({ id: entry.id, notes }).unwrap();
      toast.success('Note saved.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save the note.'));
    }
  };

  return (
    <article className={ADMIN_CARD_CLASS}>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-start justify-between gap-3 p-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{entry.fullName || entry.email}</p>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CHIP[entry.status]}`}>
              {WAITLIST_STATUS_LABELS[entry.status]}
            </span>
            {entry.notes ? <span className="rounded-full bg-[#F3EEE8] px-2.5 py-0.5 text-xs text-[#5C6D5F]">Note</span> : null}
          </div>
          <p className="mt-0.5 text-sm text-[#5C6D5F]">{entry.email}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#8A9A8D]">
            <span>Joined {formatDateTime(entry.joinedAt)}</span>
            <span>{relativeDays(entry.joinedAt)}</span>
            {entry.invitedAt ? <span>Invited {formatDateTime(entry.invitedAt)}</span> : null}
          </div>
        </div>
        <AdminChevron expanded={expanded} />
      </button>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">Status</p>
          <div className="mb-5 flex flex-wrap gap-2">
            {WAITLIST_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                disabled={!canManage || updateState.isLoading}
                onClick={() => void changeStatus(status)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  entry.status === status
                    ? 'border-[#3B6B4E] bg-[#EBF4EE] text-[#315C42]'
                    : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F6FAF7]'
                }`}
              >
                {WAITLIST_STATUS_LABELS[status]}
              </button>
            ))}
          </div>

          <label htmlFor={`notes-${entry.id}`} className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">
            Internal note
          </label>
          <textarea
            id={`notes-${entry.id}`}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            disabled={!canManage}
            rows={2}
            maxLength={1000}
            placeholder="Only visible to admins."
            className={`${ADMIN_INPUT_CLASS} h-auto py-2`}
          />
          {canManage ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={updateState.isLoading || notes === (entry.notes ?? '')}
                onClick={() => void saveNotes()}
                className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs disabled:cursor-not-allowed disabled:opacity-50`}
              >
                Save note
              </button>
            </div>
          ) : null}

          {entry.statusUpdatedByEmail ? (
            <p className="mt-3 text-xs text-[#8A9A8D]">Last changed by {entry.statusUpdatedByEmail}</p>
          ) : null}

          {canManage ? (
            <div className="mt-4 border-t border-[#E8E0D8] pt-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] px-3 py-2 text-left text-sm font-medium text-[#A32D2D] transition hover:bg-[#FEE2E2]"
                >
                  Remove from waitlist
                </button>
              ) : (
                <div className="space-y-2 rounded-lg border border-[#A32D2D]/30 bg-[#FDF0F0] p-3">
                  <p className="text-sm font-medium text-[#A32D2D]">Remove {entry.email}?</p>
                  <p className="text-xs text-[#5C6D5F]">They can join again from the website afterwards.</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void deleteEntry(entry.id)
                          .unwrap()
                          .then(() => toast.success('Removed from the waitlist.'))
                          .catch((error) => toast.error(getApiErrorMessage(error)));
                      }}
                      className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-[#A32D2D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#8A2424]"
                    >
                      Yes, remove
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(false)} className={`${ADMIN_SECONDARY_BUTTON_CLASS} flex-1`}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function AdminWaitlistPageClient() {
  const session = useAppSelector(selectAdminSession);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<WaitlistStatus | 'all'>('all');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [page, setPage] = useState(1);

  const { data, error, isLoading, isFetching } = useGetWaitlistQuery({
    search: search.trim() || undefined,
    status,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });

  const canManage = Boolean(session?.permissions.includes('waitlist.write'));
  const canExport = Boolean(session?.permissions.includes('waitlist.export'));

  const stats = data?.stats;
  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  /**
   * A plain link rather than a fetch: the response is a file download, and letting the
   * browser handle it keeps the admin cookies attached without buffering the whole CSV into
   * memory first. It carries the active filter so what you see is what you export.
   */
  const exportHref = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (status !== 'all') params.set('status', status);
    params.set('sort', sort);
    return `${API_BASE_URL}/admin/waitlist/export?${params.toString()}`;
  }, [search, sort, status]);

  const filtersActive = search.trim() !== '' || status !== 'all';

  return (
    <AdminShell requiredPermission="waitlist.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
                Waitlist
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">
                Everyone who has asked to be told when Welluna opens.
              </p>
            </div>
            {canExport ? (
              <a href={exportHref} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                Export CSV{filtersActive ? ' (filtered)' : ''}
              </a>
            ) : null}
          </div>

          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total waiting"
              value={stats?.total ?? '—'}
              hint={stats?.latestJoinedAt ? `Newest ${relativeDays(stats.latestJoinedAt)}` : 'No sign-ups yet'}
            />
            <StatCard label="Not yet invited" value={stats?.byStatus.pending ?? '—'} hint="Status: Waiting" />
            <StatCard label="Invited" value={stats?.byStatus.invited ?? '—'} hint={`${stats?.byStatus.converted ?? 0} signed up`} />
            <StatCard label="Joined this week" value={stats?.joinedLast7Days ?? '—'} hint={`${stats?.joinedLast30Days ?? 0} in 30 days`} />
          </div>

          <div className="mb-5 flex flex-col gap-3 sm:flex-row">
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email..."
              className={`${ADMIN_INPUT_CLASS} flex-1`}
            />
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as WaitlistStatus | 'all');
                setPage(1);
              }}
              className={`${ADMIN_INPUT_CLASS} sm:w-44`}
            >
              <option value="all">All statuses</option>
              {WAITLIST_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {WAITLIST_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as 'newest' | 'oldest' | 'name')}
              className={`${ADMIN_INPUT_CLASS} sm:w-44`}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Longest waiting</option>
              <option value="name">By name</option>
            </select>
          </div>

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading waitlist...</p> : null}

          {!isLoading && entries.length > 0 ? (
            <p className="mb-3 text-sm text-[#5C6D5F]">
              Showing {entries.length} of {total}
              {filtersActive ? ' matching' : ''} · page {page} of {pageCount}
              {isFetching ? ' · updating...' : ''}
            </p>
          ) : null}

          <div className="space-y-3">
            {entries.map((entry) => (
              <WaitlistRow key={entry.id} entry={entry} canManage={canManage} />
            ))}
          </div>

          {!isLoading && entries.length === 0 ? (
            <div className={`${ADMIN_CARD_CLASS} px-6 py-12 text-center`}>
              <p className="text-[#5C6D5F]">
                {filtersActive ? 'No sign-ups match those filters.' : 'Nobody has joined the waitlist yet.'}
              </p>
            </div>
          ) : null}

          {pageCount > 1 ? (
            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className={`${ADMIN_SECONDARY_BUTTON_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                Previous
              </button>
              <span className="text-sm text-[#5C6D5F]">
                Page {page} of {pageCount}
              </span>
              <button
                type="button"
                disabled={page >= pageCount}
                onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                className={`${ADMIN_SECONDARY_BUTTON_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                Next
              </button>
            </div>
          ) : null}
        </div>
      </main>
    </AdminShell>
  );
}
