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
  todo: 'Care Tasks',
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

const TYPE_MARKS: Record<SearchResultType, string> = {
  medication: 'M', appointment: 'A', document: 'D', bill: '$', preventive_care: 'P',
  contact: 'C', checkin: '✓', care_feed: 'F', todo: 'T', symptom: 'S', vital: 'V',
};

function getHref(result: SearchResult) {
  const profileId = encodeURIComponent(result.profile_id);
  if (result.result_type === 'medication') return `/medications/${encodeURIComponent(result.id)}?profileId=${profileId}`;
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
    <Link href={getHref(result)} className="group flex items-start gap-3 rounded-2xl border border-[#DCE8E0] bg-white p-4 shadow-[0_8px_20px_rgba(26,46,34,0.03)] transition hover:-translate-y-px hover:border-[#8CBD99] hover:shadow-[0_12px_28px_rgba(26,46,34,0.08)] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/10 sm:gap-4 sm:p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold sm:h-11 sm:w-11" style={{ backgroundColor: colors.bg, color: colors.text }} aria-hidden>
        {TYPE_MARKS[result.result_type]}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex rounded-md border px-2 py-1 text-[11px] font-bold" style={{ backgroundColor: colors.bg, borderColor: `${colors.text}33`, color: colors.text }}>
            {TYPE_LABELS[result.result_type]}
          </span>
          <span className="truncate text-xs font-medium text-[#789087]">{result.profile_name}</span>
        </div>
        <p className="mt-2 truncate text-[15px] font-bold text-[#1A2E22] group-hover:text-[#0B8738]">{result.title}</p>
        {result.snippet && result.snippet !== result.title ? <p className="mt-1 line-clamp-2 text-sm leading-6 text-[#5C6D5F]">{result.snippet}</p> : null}
        <p className="mt-3 text-xs font-medium text-[#789087]">Updated {date}</p>
      </div>
      <span className="mt-1 hidden shrink-0 text-lg text-[#789087] transition group-hover:translate-x-0.5 group-hover:text-[#0B8738] sm:block" aria-hidden>→</span>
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
    if (!shouldSearch) return 'Enter at least 2 characters to search across medications, appointments, documents, bills, care tasks, contacts, and more.';
    if (isFetching) return 'Searching...';
    if (error) return getApiErrorMessage(error, 'Search failed. Please try again.');
    if (!data || data.total === 0) return `No results for "${trimmed}"`;
    return `${data.total} result${data.total === 1 ? '' : 's'} for "${trimmed}"`;
  }, [data, error, isFetching, shouldSearch, trimmed]);

  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-7">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#315C42]">Find anything</p>
        <h1 className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.7px] text-[#1A2E22] sm:text-[38px]">Search</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#789087] sm:text-base">Search across your care circle, appointments, medications, documents, and daily care records.</p>
      </header>

      <section className="rounded-2xl border border-[#DCE8E0] bg-[#F7FBF8] p-4 shadow-[0_10px_24px_rgba(26,46,34,0.04)] sm:p-5" aria-label="Search controls">
        <form
          className="flex flex-col gap-3 sm:flex-row"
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
            placeholder="Search by name, title, or keyword"
            aria-label="Search by name, title, or keyword"
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-[#DCE8E0] bg-white px-4 text-sm text-[#1A2E22] outline-none transition placeholder:text-[#9AAEA1] focus:border-[#0B8738] focus:ring-4 focus:ring-[#0B8738]/10"
          />
          <button type="submit" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0B8738] px-6 text-sm font-bold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/15 sm:min-w-28">Search</button>
        </form>
        <p className="mt-3 text-sm text-[#5C6D5F]" role={error ? 'alert' : 'status'}>{message}</p>
      </section>

      {error ? <div className="rounded-2xl border border-[#F4B8C0] bg-[#FFF0F2] p-5 text-sm text-[#A9293D]" role="alert">{getApiErrorMessage(error, 'Search failed. Please try again.')}</div> : null}

      {!error && data
        ? TYPE_ORDER.filter((type) => (data.grouped[type]?.length ?? 0) > 0).map((type) => (
            <section key={type} aria-labelledby={`search-${type}`}>
              <div className="mb-3 flex items-center gap-3">
                <h2 id={`search-${type}`} className="text-xs font-bold uppercase tracking-[0.18em] text-[#315C42]">{TYPE_LABELS[type]}</h2>
                <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-[#B8D9C2] bg-[#F1F8F3] px-2 py-1 text-[11px] font-bold text-[#0B8738]">{data.grouped[type].length}</span>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">{data.grouped[type].map((result) => <SearchResultCard key={`${result.result_type}-${result.id}`} result={result} />)}</div>
            </section>
          ))
        : null}

      {!error && shouldSearch && data?.total === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#B8D9C2] bg-[#F7FBF8] px-5 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF4EE] text-lg font-bold text-[#0B8738]" aria-hidden>⌕</span>
          <p className="mt-4 text-base font-bold text-[#1A2E22]">No results found</p>
          <p className="mt-1 text-sm text-[#789087]">Try different keywords or check the spelling.</p>
        </div>
      ) : null}
    </div>
  );
}
