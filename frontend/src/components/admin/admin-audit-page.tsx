'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetAdminAuditQuery } from '@/store/api/adminApi';
import { AdminGate } from './admin-dashboard';

const ACTION_COLORS: Record<string, string> = {
  view: 'bg-[#EBF4EE] text-[#2d5c3d]',
  create: 'bg-[#F0EEF8] text-[#4a3d7a]',
  update: 'bg-[#FEF7E8] text-[#9b6a18]',
  delete: 'bg-[#fdf4f2] text-[#9b4336]',
  log: 'bg-[#EBF4EE] text-[#2d5c3d]',
  upload: 'bg-[#F0EEF8] text-[#4a3d7a]',
  invite: 'bg-[#FEF7E8] text-[#9b6a18]',
  export: 'bg-[#FEF7E8] text-[#9b6a18]',
  admin: 'bg-[#F0EEF8] text-[#4a3d7a]',
};

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getActionClass(action: string) {
  const prefix = action.split('_')[0] ?? '';
  return ACTION_COLORS[prefix] ?? 'bg-[#F3EEE8] text-[#5C6D5F]';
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
  const query = useMemo(
    () => ({
      page,
      limit: 50,
      filterEmail: filterEmail.trim() || undefined,
      action: action.trim() || undefined,
    }),
    [action, filterEmail, page],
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
            <Link href="/admin" className="text-sm text-[#5C6D5F] transition-colors hover:text-[#1A2E22]">Back to admin</Link>
          </div>

          <form
            className="flex flex-wrap gap-3"
            onSubmit={(event) => {
              event.preventDefault();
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
                  setPage(1);
                }}
                className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
              >
                Clear
              </button>
            ) : null}
          </form>

          {error ? <div className="rounded-2xl border border-[#A32D2D]/30 bg-[#FDF0F0] px-5 py-4 text-sm text-[#A32D2D]">{getApiErrorMessage(error)}</div> : null}

          <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8E0D8] bg-[#F3EEE8]">
                    {['Time', 'User', 'Action', 'Resource', 'Details'].map((heading) => (
                      <th key={heading} className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-[#5C6D5F]">{heading}</th>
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
                      <tr key={log.id} className="hover:bg-[#F3EEE8]">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5C6D5F]">{formatDateTime(log.created_at)}</td>
                        <td className="max-w-[180px] px-4 py-3 text-xs text-[#1A2E22]">
                          <p className="truncate">{log.user_name ?? log.user_email ?? 'Unknown'}</p>
                          {log.user_name && log.user_email && log.user_name !== log.user_email ? (
                            <p className="truncate text-[10px] text-[#5C6D5F]">{log.user_email}</p>
                          ) : null}
                          <p className="truncate font-mono text-[10px] text-[#5C6D5F]">{log.user_id ? `${log.user_id.slice(0, 8)}...` : '-'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${getActionClass(log.action)}`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5C6D5F]">
                          <p>{log.resource_type ?? '-'}</p>
                          {log.resource_id ? <p className="mt-1 font-mono text-[10px] text-[#8A9A8D]">{log.resource_id.slice(0, 8)}...</p> : null}
                        </td>
                        <td className="max-w-[240px] px-4 py-3 text-xs text-[#5C6D5F]">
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
                  <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8] disabled:opacity-40">Previous</button>
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8] disabled:opacity-40">Next</button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </AdminGate>
  );
}
