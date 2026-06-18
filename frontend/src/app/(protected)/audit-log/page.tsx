'use client';

import Link from 'next/link';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes } from '@/lib/routes';
import { useGetAuditLogQuery } from '@/store/api/auditApi';
import type { AuditLogEntry } from '@/types/audit';

const ACTION_COLORS: Record<string, { bg: string; text: string }> = {
  view: { bg: '#EBF4EE', text: '#2d5c3d' },
  create: { bg: '#F0EEF8', text: '#4a3d7a' },
  update: { bg: '#FEF7E8', text: '#9b6a18' },
  delete: { bg: '#fdf4f2', text: '#9b4336' },
  log: { bg: '#EBF4EE', text: '#2d5c3d' },
  upload: { bg: '#F0EEF8', text: '#4a3d7a' },
  invite: { bg: '#FEF7E8', text: '#9b6a18' },
  export: { bg: '#FEF7E8', text: '#9b6a18' },
  login: { bg: '#F3EEE8', text: '#5C6D5F' },
  logout: { bg: '#F3EEE8', text: '#5C6D5F' },
  admin: { bg: '#F0EEF8', text: '#4a3d7a' },
};

function formatAction(action: string) {
  return action.replace(/_/g, ' ').replace(/\b\w/g, (match) => match.toUpperCase());
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getActionColor(action: string) {
  const prefix = action.split('_')[0] ?? '';
  return ACTION_COLORS[prefix] ?? { bg: '#F3EEE8', text: '#5C6D5F' };
}

function formatMetadata(metadata: AuditLogEntry['metadata']) {
  if (!metadata || Object.keys(metadata).length === 0) return null;

  return Object.entries(metadata)
    .filter(([key]) => !['userFullName'].includes(key))
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(' · ');
}

function AuditRow({ log }: { log: AuditLogEntry }) {
  const colors = getActionColor(log.action);
  const metadata = formatMetadata(log.metadata);

  return (
    <article className="rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: colors.bg, color: colors.text }}>
              {formatAction(log.action)}
            </span>
            <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs text-[#5C6D5F]">
              {log.resource_type}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#8A9A8D]">
            <span>{log.user_name ?? log.user_email ?? 'Unknown user'}</span>
            {log.resource_id ? <span>ID: {log.resource_id.slice(0, 8)}...</span> : null}
            {metadata ? <span>{metadata}</span> : null}
          </div>
        </div>
        <time dateTime={log.created_at} className="shrink-0 text-xs text-[#8A9A8D]">
          {formatDate(log.created_at)}
        </time>
      </div>
    </article>
  );
}

export default function AuditLogPage() {
  const { data, error, isLoading, isFetching } = useGetAuditLogQuery({ limit: 200 });
  const logs = data?.logs ?? [];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          Audit Log
        </h1>
        <p className="mt-1 text-sm text-[#5C6D5F]">
          A record of all actions taken in your account. Retained for 6 years per HIPAA requirements.
        </p>
      </section>

      {error ? (
        <section className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32]">
          {getApiErrorMessage(error, 'Could not load audit log. Please try again.')}
        </section>
      ) : isLoading || isFetching ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center text-sm text-[#5C6D5F]">
          Loading audit log...
        </section>
      ) : logs.length === 0 ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
          <p className="text-[#5C6D5F]">No audit events recorded yet.</p>
        </section>
      ) : (
        <section className="space-y-2">
          {logs.map((log) => (
            <AuditRow key={log.id} log={log} />
          ))}
        </section>
      )}

      <div className="text-center">
        <p className="text-xs text-[#8A9A8D]">Showing the 200 most recent events. Full log retained per HIPAA requirements.</p>
        <Link href={authRoutes.settings} className="mt-3 inline-flex text-sm font-medium text-[#45785A] underline-offset-2 hover:underline">
          Back to settings
        </Link>
      </div>
    </div>
  );
}
