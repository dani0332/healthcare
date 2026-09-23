'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { buildInternalUrl } from '@/lib/routes';
import { useGetAdminAuditQuery } from '@/store/api/adminApi';
import type { AdminAuditLogEntry } from '@/types/admin';
import { AdminShell } from './admin-shell';
import { ADMIN_CARD_CLASS, ADMIN_INPUT_CLASS, ADMIN_PRIMARY_BUTTON_CLASS, ADMIN_SECONDARY_BUTTON_CLASS, ADMIN_WIDE_CONTENT_CLASS } from './admin-ui';

const PAGE_SIZE = 50;

function readPage(value: string | null) {
  const parsed = Number.parseInt(value ?? '1', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
}

function formatLabel(value: string | null | undefined) {
  if (!value) return '-';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function metadataSummary(log: AdminAuditLogEntry) {
  const json = log.metadata && Object.keys(log.metadata).length ? JSON.stringify(log.metadata) : '';
  if (!json) return 'View event details';
  return json.length > 80 ? `${json.slice(0, 80)}...` : json;
}

function metadataEntries(metadata: Record<string, unknown> | null | undefined) {
  return Object.entries(metadata ?? {}).filter(([, value]) => value !== null && value !== undefined && value !== '');
}

function renderMetadataValue(value: unknown) {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

function AuditDetails({ log }: { log: AdminAuditLogEntry }) {
  return (
    <details>
      <summary className="cursor-pointer truncate text-xs font-medium text-[#315C42]">{metadataSummary(log)}</summary>
      <div className="mt-2 space-y-3 rounded-lg border border-[#E6EDEB] bg-[#F7FBF8] p-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <p><strong>IP:</strong> {log.ip_address || '-'}</p>
          <p><strong>Profile:</strong> {log.profile_id || '-'}</p>
          <p className="break-all sm:col-span-2"><strong>User agent:</strong> {log.user_agent || '-'}</p>
        </div>
        {metadataEntries(log.metadata).length > 0 ? (
          <dl className="divide-y divide-[#E6EDEB] rounded-md border border-[#E6EDEB] bg-white">
            {metadataEntries(log.metadata).map(([key, value]) => (
              <div key={key} className="grid gap-1 px-3 py-2 sm:grid-cols-[140px_1fr]">
                <dt className="font-semibold text-[#1E2E28]">{formatLabel(key)}</dt>
                <dd className="break-all font-mono text-[10px] text-[#5C6D5F]">{renderMetadataValue(value)}</dd>
              </div>
            ))}
          </dl>
        ) : <p>No metadata recorded for this event.</p>}
      </div>
    </details>
  );
}

export function AdminAuditPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = readPage(searchParams.get('page'));
  const appliedEmail = searchParams.get('filterEmail') ?? '';
  const appliedAction = searchParams.get('action') ?? '';
  const appliedResourceType = searchParams.get('resourceType') ?? '';
  const [filterEmail, setFilterEmail] = useState(appliedEmail);
  const [action, setAction] = useState(appliedAction);
  const [resourceType, setResourceType] = useState(appliedResourceType);
  const query = useMemo(() => ({
    page,
    limit: PAGE_SIZE,
    filterEmail: appliedEmail.trim() || undefined,
    action: appliedAction.trim() || undefined,
    resourceType: appliedResourceType.trim() || undefined,
  }), [appliedAction, appliedEmail, appliedResourceType, page]);
  const { data, error, isLoading, isFetching } = useGetAdminAuditQuery(query);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function navigate(nextPage: number, email = appliedEmail, nextAction = appliedAction, nextResourceType = appliedResourceType) {
    router.replace(buildInternalUrl('/admin/dashboard/audit', {
      page: nextPage > 1 ? String(nextPage) : undefined,
      filterEmail: email.trim() || undefined,
      action: nextAction.trim() || undefined,
      resourceType: nextResourceType.trim() || undefined,
    }));
  }

  return (
    <AdminShell requiredPermission="audit.read">
      <main className="min-h-screen px-4 py-8">
        <div className={`${ADMIN_WIDE_CONTENT_CLASS} space-y-6`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1E2E28]">Platform Audit Log</h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">{total} total events across all users</p>
            </div>
            <Link href="/admin/dashboard" className="text-sm text-[#5C6D5F] transition-colors hover:text-[#1A2E22]">Back to admin</Link>
          </div>

          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]" onSubmit={(event) => { event.preventDefault(); navigate(1, filterEmail, action, resourceType); }}>
            <input value={filterEmail} onChange={(event) => setFilterEmail(event.target.value)} placeholder="Filter by name, email, or partial email..." className={ADMIN_INPUT_CLASS} />
            <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Search action..." className={ADMIN_INPUT_CLASS} />
            <input value={resourceType} onChange={(event) => setResourceType(event.target.value)} placeholder="Search resource..." className={ADMIN_INPUT_CLASS} />
            <button type="submit" className={ADMIN_PRIMARY_BUTTON_CLASS}>Filter</button>
            {appliedEmail || appliedAction || appliedResourceType ? <button type="button" onClick={() => { setFilterEmail(''); setAction(''); setResourceType(''); navigate(1, '', '', ''); }} className={ADMIN_SECONDARY_BUTTON_CLASS}>Clear</button> : null}
          </form>

          {error ? <div className="rounded-2xl border border-[#A32D2D]/30 bg-[#FDF0F0] px-5 py-4 text-sm text-[#A32D2D]">{getApiErrorMessage(error)}</div> : null}

          {!error ? <div className={`${ADMIN_CARD_CLASS} overflow-hidden`}>
            <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[980px] text-sm">
              <thead><tr className="border-b border-[#E6EDEB] bg-[#F7FBF8]">{['Time', 'User', 'Action', 'Resource', 'Details'].map((heading) => <th key={heading} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#E6EDEB]">
                {isLoading || isFetching ? <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5C6D5F]">Loading audit log...</td></tr> : (data?.logs ?? []).length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5C6D5F]">No audit log entries found.</td></tr> : (data?.logs ?? []).map((log) => <tr key={log.id} className="align-top transition-colors hover:bg-[#F7FBF8]">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5C6D5F]">{formatDateTime(log.created_at)}</td>
                  <td className="max-w-[200px] px-4 py-3 text-xs text-[#1A2E22]"><p className="truncate font-semibold">{log.user_name || 'Unknown user'}</p><p className="truncate text-[#5C6D5F]">{log.user_email || 'No email recorded'}</p><p className="truncate font-mono text-[10px] text-[#8A9A8D]">{log.user_id ? `${log.user_id.slice(0, 8)}...` : '-'}</p></td>
                  <td className="px-4 py-3"><span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">{formatLabel(log.action)}</span></td>
                  <td className="px-4 py-3 text-xs text-[#5C6D5F]"><p>{formatLabel(log.resource_type)}</p>{log.resource_id ? <p className="mt-1 font-mono text-[10px]">{log.resource_id}</p> : null}</td>
                  <td className="max-w-[360px] px-4 py-3 text-xs text-[#5C6D5F]"><AuditDetails log={log} /></td>
                </tr>)}
              </tbody>
            </table></div>
            <div className="space-y-3 p-3 md:hidden">
              {isLoading || isFetching ? <p className="px-1 py-6 text-center text-sm text-[#5C6D5F]">Loading audit log...</p> : null}
              {!isLoading && !isFetching && (data?.logs ?? []).length === 0 ? <p className="px-1 py-6 text-center text-sm text-[#5C6D5F]">No audit log entries found.</p> : null}
              {!isLoading && !isFetching ? (data?.logs ?? []).map((log) => (
                <article key={log.id} className="rounded-xl border border-[#E6EDEB] bg-[#FCFEFC] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#5C6D5F]">{formatDateTime(log.created_at)}</p>
                      <p className="mt-1 truncate font-semibold text-[#1E2E28]">{log.user_name || 'Unknown user'}</p>
                      <p className="truncate text-xs text-[#5C6D5F]">{log.user_email || 'No email recorded'}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">{formatLabel(log.action)}</span>
                  </div>
                  <div className="mt-3 grid gap-2 border-t border-[#E6EDEB] pt-3 text-xs text-[#5C6D5F]">
                    <p><span className="font-medium text-[#1E2E28]">Resource:</span> {formatLabel(log.resource_type)}</p>
                    {log.resource_id ? <p className="break-all font-mono text-[10px]">{log.resource_id}</p> : null}
                    <AuditDetails log={log} />
                  </div>
                </article>
              )) : null}
            </div>
            {totalPages > 1 ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDEB] px-4 py-3"><p className="text-xs text-[#5C6D5F]">Page {page} of {totalPages}</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => navigate(page - 1)} className={ADMIN_SECONDARY_BUTTON_CLASS}>Previous</button><button type="button" disabled={page >= totalPages} onClick={() => navigate(page + 1)} className={ADMIN_SECONDARY_BUTTON_CLASS}>Next</button></div></div> : null}
          </div> : null}
        </div>
      </main>
    </AdminShell>
  );
}
