'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { buildInternalUrl } from '@/lib/routes';
import { useGetAdminAuditQuery } from '@/store/api/adminApi';
import type { AdminAuditLogEntry } from '@/types/admin';
import { AdminGate } from './admin-dashboard';

const PAGE_SIZE = 50;

function readPage(value: string | null) {
  const parsed = Number.parseInt(value ?? '1', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
}

function metadataSummary(log: AdminAuditLogEntry) {
  const json = log.metadata && Object.keys(log.metadata).length ? JSON.stringify(log.metadata) : '';
  if (!json) return 'View request details';
  return json.length > 80 ? `${json.slice(0, 80)}...` : json;
}

export function AdminAuditPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = readPage(searchParams.get('page'));
  const appliedEmail = searchParams.get('filterEmail') ?? '';
  const appliedAction = searchParams.get('action') ?? '';
  const [filterEmail, setFilterEmail] = useState(appliedEmail);
  const [action, setAction] = useState(appliedAction);
  const query = useMemo(() => ({ page, limit: PAGE_SIZE, filterEmail: appliedEmail.trim() || undefined, action: appliedAction.trim() || undefined }), [appliedAction, appliedEmail, page]);
  const { data, error, isLoading, isFetching } = useGetAdminAuditQuery(query);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function navigate(nextPage: number, email = appliedEmail, nextAction = appliedAction) {
    router.replace(buildInternalUrl('/admin/dashboard/audit', {
      page: nextPage > 1 ? String(nextPage) : undefined,
      filterEmail: email.trim() || undefined,
      action: nextAction.trim() || undefined,
    }));
  }

  return (
    <AdminGate>
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl text-[#1A2E22]">Platform Audit Log</h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">{total} total events across all users</p>
            </div>
            <Link href="/admin/dashboard" className="text-sm text-[#5C6D5F] transition-colors hover:text-[#1A2E22]">Back to admin</Link>
          </div>

          <form className="flex flex-wrap gap-3" onSubmit={(event) => { event.preventDefault(); navigate(1, filterEmail, action); }}>
            <input value={filterEmail} onChange={(event) => setFilterEmail(event.target.value)} placeholder="Filter by name, email, or partial email..." className="w-72 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none placeholder:text-[#5C6D5F] focus:border-[#7BAE8A]" />
            <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by exact action..." className="w-52 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none placeholder:text-[#5C6D5F] focus:border-[#7BAE8A]" />
            <button type="submit" className="rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90">Filter</button>
            {appliedEmail || appliedAction ? <button type="button" onClick={() => { setFilterEmail(''); setAction(''); navigate(1, '', ''); }} className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#5C6D5F] hover:bg-[#F3EEE8]">Clear</button> : null}
          </form>

          {error ? <div className="rounded-2xl border border-[#A32D2D]/30 bg-[#FDF0F0] px-5 py-4 text-sm text-[#A32D2D]">{getApiErrorMessage(error)}</div> : null}

          {!error ? <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white">
            <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-sm">
              <thead><tr className="border-b border-[#E8E0D8] bg-[#F3EEE8]">{['Time', 'User', 'Action', 'Resource', 'Details'].map((heading) => <th key={heading} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {isLoading || isFetching ? <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5C6D5F]">Loading audit log...</td></tr> : (data?.logs ?? []).length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5C6D5F]">No audit log entries found.</td></tr> : (data?.logs ?? []).map((log) => <tr key={log.id} className="align-top transition-colors hover:bg-[#F3EEE8]">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5C6D5F]">{formatDateTime(log.created_at)}</td>
                  <td className="max-w-[200px] px-4 py-3 text-xs text-[#1A2E22]"><p className="truncate font-semibold">{log.user_name || 'Unknown user'}</p><p className="truncate text-[#5C6D5F]">{log.user_email || 'No email recorded'}</p><p className="truncate font-mono text-[10px] text-[#8A9A8D]">{log.user_id ? `${log.user_id.slice(0, 8)}...` : '-'}</p></td>
                  <td className="px-4 py-3"><span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">{log.action}</span></td>
                  <td className="px-4 py-3 text-xs text-[#5C6D5F]"><p>{log.resource_type || '-'}</p>{log.resource_id ? <p className="mt-1 font-mono text-[10px]">{log.resource_id}</p> : null}</td>
                  <td className="max-w-[320px] px-4 py-3 text-xs text-[#5C6D5F]"><details><summary className="cursor-pointer truncate font-mono text-[10px] text-[#45785A]">{metadataSummary(log)}</summary><div className="mt-2 space-y-1 rounded-lg border border-[#E8E0D8] bg-[#F9F6F2] p-3"><p><strong>IP:</strong> {log.ip_address || '-'}</p><p className="break-all"><strong>User agent:</strong> {log.user_agent || '-'}</p><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all text-[10px]">{JSON.stringify(log.metadata ?? {}, null, 2)}</pre></div></details></td>
                </tr>)}
              </tbody>
            </table></div>
            {totalPages > 1 ? <div className="flex items-center justify-between border-t border-[#E8E0D8] px-4 py-3"><p className="text-xs text-[#5C6D5F]">Page {page} of {totalPages}</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => navigate(page - 1)} className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-xs text-[#5C6D5F] disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => navigate(page + 1)} className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-xs text-[#5C6D5F] disabled:opacity-40">Next</button></div></div> : null}
          </div> : null}
        </div>
      </main>
    </AdminGate>
  );
}
