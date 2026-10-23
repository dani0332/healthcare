'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGlobalSearchQuery } from '@/store/api/searchApi';
import type { SearchResult, SearchResultType } from '@/types/search';

const TYPE_LABELS: Record<SearchResultType, string> = {
  medication: 'Medications',
  appointment: 'Appointments',
  document: 'Documents',
  bill: 'Bills',
  preventive_care: 'Preventive Care',
  contact: 'Contacts',
  checkin: 'Daily Check-in',
  care_feed: 'Care Feed',
  todo: 'To-Dos',
  symptom: 'Symptoms',
  vital: 'Vitals',
};

const TYPE_COLORS: Record<SearchResultType, { bg: string; text: string }> = {
  medication: { bg: '#EBF4EE', text: '#2D6A4F' },
  appointment: { bg: '#FDF3EC', text: '#C47A3A' },
  document: { bg: '#EBF1FB', text: '#1A5FA0' },
  bill: { bg: '#FDF0E8', text: '#8B4A24' },
  preventive_care: { bg: '#F5F0FA', text: '#6E4E8F' },
  contact: { bg: '#ECF7F7', text: '#2E6F73' },
  checkin: { bg: '#EBF4EE', text: '#2D6A4F' },
  care_feed: { bg: '#F3EEE8', text: '#5C6D5F' },
  todo: { bg: '#FDF0E8', text: '#8B4A24' },
  symptom: { bg: '#FCEBEB', text: '#A32D2D' },
  vital: { bg: '#FEF9C3', text: '#854D0E' },
};

const TYPE_ORDER: SearchResultType[] = [
  'medication',
  'appointment',
  'document',
  'bill',
  'preventive_care',
  'contact',
  'checkin',
  'todo',
  'symptom',
  'vital',
];

function getHref(result: SearchResult) {
  const profileId = encodeURIComponent(result.profile_id);
  if (result.result_type === 'medication') return `/medications?profileId=${profileId}`;
  if (result.result_type === 'appointment') return `/appointments?profileId=${profileId}`;
  if (result.result_type === 'document') return `/documents?profileId=${profileId}`;
  if (result.result_type === 'bill') return `/bills?profileId=${profileId}`;
  if (result.result_type === 'preventive_care') return `/preventive-care?profileId=${profileId}`;
  if (result.result_type === 'contact') return result.profile_id ? `/contacts?profileId=${profileId}` : '/contacts';
  if (result.result_type === 'checkin') return `/checkin?profileId=${profileId}`;
  if (result.result_type === 'todo') return `/todos/${encodeURIComponent(result.id)}`;
  if (result.result_type === 'symptom') return `/symptoms?profileId=${profileId}`;
  return `/vitals?profileId=${profileId}`;
}

function SearchResultCard({ result }: { result: SearchResult }) {
  const colors = TYPE_COLORS[result.result_type];
  const date = new Date(result.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <Link href={getHref(result)} className="block rounded-lg border border-[#E8E0D8] bg-white p-4 transition hover:border-[#3B6B4E] hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: colors.bg, color: colors.text }}>
              {TYPE_LABELS[result.result_type]}
            </span>
            <span className="truncate text-xs text-[#5C6D5F]">{result.profile_name}</span>
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-[#1A2E22]">{result.title}</p>
          {result.snippet && result.snippet !== result.title ? <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#5C6D5F]">{result.snippet}</p> : null}
        </div>
        <span className="shrink-0 text-xs text-[#5C6D5F]">{date}</span>
      </div>
    </Link>
  );
}

export function SearchPageClient({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const trimmed = initialQuery.trim();
  const shouldSearch = trimmed.length >= 2;
  const { data, error, isFetching } = useGlobalSearchQuery(trimmed, { skip: !shouldSearch });

  const message = useMemo(() => {
    if (!shouldSearch) return 'Enter at least 2 characters to search across medications, appointments, documents, bills, to-dos, contacts, and more.';
    if (isFetching) return 'Searching...';
    if (error) return getApiErrorMessage(error, 'Search failed. Please try again.');
    if (!data || data.total === 0) return `No results for "${trimmed}"`;
    return `${data.total} result${data.total === 1 ? '' : 's'} for "${trimmed}"`;
  }, [data, error, isFetching, shouldSearch, trimmed]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">Search</h1>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const next = query.trim();
            if (next.length >= 2) router.push(`/search?q=${encodeURIComponent(next)}`);
          }}
        >
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={100}
            placeholder="Search..."
            className="min-w-0 flex-1 rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E]"
          />
          <button type="submit" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25">Search</button>
        </form>
        <p className="mt-3 text-sm text-[#5C6D5F]">{message}</p>
      </div>

      {!error && data
        ? TYPE_ORDER.filter((type) => (data.grouped[type]?.length ?? 0) > 0).map((type) => (
            <section key={type}>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[#5C6D5F]">
                {TYPE_LABELS[type]} ({data.grouped[type].length})
              </h2>
              <div className="space-y-2">{data.grouped[type].map((result) => <SearchResultCard key={`${result.result_type}-${result.id}`} result={result} />)}</div>
            </section>
          ))
        : null}

      {!error && shouldSearch && data?.total === 0 ? (
        <div className="rounded-lg border border-[#E8E0D8] bg-white p-8 text-center">
          <p className="text-sm text-[#5C6D5F]">No results found. Try different keywords or check the spelling.</p>
        </div>
      ) : null}
    </div>
  );
}
