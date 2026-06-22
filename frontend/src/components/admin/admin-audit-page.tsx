'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetAdminAuditQuery } from '@/store/api/adminApi';
import { AdminGate } from './admin-dashboard';

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function truncateJson(value: Record<string, unknown> | null, maxLength = 80) {
  if (!value || Object.keys(value).length === 0) return null;
  const json = JSON.stringify(value);
  return json.length > maxLength ? `${json.slice(0, maxLength)}...` : json;
}

export function AdminAuditPageClient() {
  const [page, setPage] = useState(1);
  const [filterEmail, setFilterEmail] = useState('');
  const [action, setAction] = useState('');
  const [appliedEmail, setAppliedEmail] = useState('');
  const [appliedAction, setAppliedAction] = useState('');
  const query = useMemo(
    () => ({
      page,
      limit: 50,
      filterEmail: appliedEmail.trim() || undefined,
      action: appliedAction.trim() || undefined,
    }),
    [appliedAction, appliedEmail, page],
  );
  const { data, error, isLoading } = useGetAdminAuditQuery(query);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 50));

  return (
    <AdminGate>
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">
                Platform Audit Log
              </h1>
              <p className="mt-1 text-sm text-[#5C6D5F]">{total} total events across all users</p>
            </div>
            <Link href="/admin" className="text-sm text-[#5C6D5F] transition-colors hover:text-[#1A2E22]">&larr; Back to admin</Link>
          </div>

          <form
            className="flex flex-wrap gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedEmail(filterEmail);
              setAppliedAction(action);
              setPage(1);
            }}
          >
            <input value={filterEmail} onChange={(event) => setFilterEmail(event.target.value)} placeholder="Filter by email or partial email..." className="w-64 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none placeholder:text-[#5C6D5F] focus:border-[#7BAE8A]" />
            <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by action..." className="w-48 rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none placeholder:text-[#5C6D5F] focus:border-[#7BAE8A]" />
            <button type="submit" className="rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90">Filter</button>
            {filterEmail || action ? (
              <button
                type="button"
                onClick={() => {
                  setFilterEmail('');
                  setAction('');
                  setAppliedEmail('');
                  setAppliedAction('');
                  setPage(1);
                }}
                className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
              >
                Clear
              </button>
            ) : null}
          </form>

          {error ? <div className="rounded-2xl border border-[#A32D2D]/30 bg-[#FDF0F0] px-5 py-4 text-sm text-[#A32D2D]">{getApiErrorMessage(error)}</div> : null}

          {!error ? <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8E0D8] bg-[#F3EEE8]">
                    {['Time', 'User', 'Action', 'Resource', 'Details'].map((heading) => (
                      <th key={heading} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E0D8]">
                  {isLoading ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[#5C6D5F]">Loading audit log...</td></tr>
                  ) : (data?.logs ?? []).length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[#5C6D5F]">No audit log entries found.</td></tr>
                  ) : (
                    (data?.logs ?? []).map((log) => (
                      <tr key={log.id} className="transition-colors hover:bg-[#F3EEE8]">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5C6D5F]">{formatDateTime(log.created_at)}</td>
                        <td className="max-w-[180px] px-4 py-3 text-xs text-[#1A2E22]">
                          <p className="truncate">{log.user_email ?? 'Unknown'}</p>
                          <p className="truncate font-mono text-[10px] text-[#5C6D5F]">{log.user_id ? `${log.user_id.slice(0, 8)}...` : '-'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#2D6A4F]">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5C6D5F]">
                          {log.resource_type ?? '-'}
                        </td>
                        <td className="max-w-[200px] px-4 py-3 text-xs text-[#5C6D5F]">
                          {truncateJson(log.metadata) ? <span className="block truncate font-mono text-[10px]">{truncateJson(log.metadata)}</span> : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-[#E8E0D8] px-4 py-3">
                <p className="text-xs text-[#5C6D5F]">Page {page} of {totalPages}</p>
                <div className="flex gap-2">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8] disabled:opacity-40">&larr; Previous</button>
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8] disabled:opacity-40">Next &rarr;</button>
                </div>
              </div>
            ) : null}
          </div> : null}
        </div>
      </main>
    </AdminGate>
  );
}
