'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useGetAuditLogQuery } from '@/store/api/auditApi';
import type { AuditLogEntry } from '@/types/audit';

/**
 * The badge colour for each kind of action.
 *
 * Reading is green, changing is amber, removing is red, and anything to do with a session is
 * neutral — so the shape of a day's activity reads at a glance without the key. The cream
 * fills these used to carry came from the previous design and matched nothing else left in
 * the app.
 */
const ACTION_COLORS: Record<string, { bg: string; text: string }> = {
  view: { bg: '#EBF4EE', text: '#2D6A4F' },
  create: { bg: '#EBF4EE', text: '#2D6A4F' },
  log: { bg: '#EBF4EE', text: '#2D6A4F' },
  upload: { bg: '#EBF4EE', text: '#2D6A4F' },
  update: { bg: '#FFF7E8', text: '#8A5A13' },
  invite: { bg: '#FFF7E8', text: '#8A5A13' },
  export: { bg: '#FFF7E8', text: '#8A5A13' },
  accept: { bg: '#FFF7E8', text: '#8A5A13' },
  send: { bg: '#FFF7E8', text: '#8A5A13' },
  delete: { bg: '#FDF4F2', text: '#9B4336' },
  remove: { bg: '#FDF4F2', text: '#9B4336' },
  revoke: { bg: '#FDF4F2', text: '#9B4336' },
  login: { bg: '#F5F8F6', text: '#43584B' },
  logout: { bg: '#F5F8F6', text: '#43584B' },
  password: { bg: '#F5F8F6', text: '#43584B' },
  email: { bg: '#F5F8F6', text: '#43584B' },
};

function formatAction(action: string) {
  return action.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getActionColor(action: string) {
  const prefix = action.split('_')[0] ?? '';
  return ACTION_COLORS[prefix] ?? { bg: '#F5F8F6', text: '#43584B' };
}

/** An ISO timestamp as a date someone can read. Anything else is returned unchanged. */
function formatMetadataValue(value: unknown) {
  if (typeof value === 'object') return JSON.stringify(value);

  const text = String(value);
  // Metadata is free-form, and a date range printed raw read as
  // "To: 2026-11-06T16:32:06.227Z" in the middle of a sentence.
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
    const parsed = new Date(text);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
  }

  return text;
}

function formatMetadata(metadata: AuditLogEntry['metadata']) {
  if (!metadata) return null;

  const entries = Object.entries(metadata)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .slice(0, 4);

  if (!entries.length) return null;

  return entries.map(([key, value]) => `${formatAction(key)}: ${formatMetadataValue(value)}`).join(' · ');
}

export default function AuditLogPage() {
  const { data, isLoading, isFetching, isError, refetch } = useGetAuditLogQuery({ limit: 200 });
  const logs = useMemo(() => data?.logs ?? [], [data?.logs]);

  return (
    <main className="-mx-4 -my-6 min-h-full bg-white px-4 pb-12 pt-6 sm:-mx-6 sm:px-6 sm:pb-16 sm:pt-8 lg:-mx-6">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-8">
          <Link href="/settings" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#315C42] hover:text-[#1A2E22]">
            <span aria-hidden>&lt;</span>
            Back to settings
          </Link>
          <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">Audit Log</h1>
          <p className="mt-1 text-sm text-[#5C6D5F]">
            A record of actions taken in your account.
          </p>
        </div>

        {isError ? (
          <section className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-4 text-sm text-[#7a3d32]">
            <p>Could not load audit log. Please try again.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-full border border-[#c45c4a]/35 bg-white px-4 py-2 text-sm font-semibold text-[#7a3d32]"
            >
              Retry
            </button>
          </section>
        ) : isLoading || isFetching ? (
          <section className="rounded-2xl border border-[#DDE7E1] bg-white px-6 py-12 text-center text-sm text-[#5C6D5F]">
            Loading audit log...
          </section>
        ) : logs.length === 0 ? (
          <section className="rounded-2xl border border-[#DDE7E1] bg-white px-6 py-12 text-center">
            <p className="text-[#5C6D5F]">No audit events recorded yet.</p>
          </section>
        ) : (
          <section className="space-y-2">
            {logs.map((log) => {
              const colors = getActionColor(log.action);
              const metadata = formatMetadata(log.metadata);
              return (
                <article key={log.id} className="rounded-2xl border border-[#DDE7E1] bg-white px-5 py-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: colors.bg, color: colors.text }}>
                          {formatAction(log.action)}
                        </span>
                        <span className="rounded-full border border-[#DDE7E1] bg-[#F5F8F6] px-2.5 py-0.5 text-xs text-[#43584B]">
                          {formatAction(log.resource_type)}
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
            })}
          </section>
        )}

        <p className="mt-6 text-center text-xs text-[#8A9A8D]">
          Showing the 200 most recent events.
        </p>
      </div>
    </main>
  );
}
