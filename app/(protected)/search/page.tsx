import { globalSearch, SearchResult, SearchResultType } 
  from '@/app/actions/search'

const TYPE_LABELS: Record<SearchResultType, string> = {
  medication: 'Medications',
  appointment: 'Appointments',
  document: 'Documents',
  care_feed: 'Care Feed',
  vital: 'Vitals',
}

const TYPE_COLORS: Record<SearchResultType, { 
  bg: string; text: string 
}> = {
  medication:  { bg: '#EBF4EE', text: '#2D6A4F' },
  appointment: { bg: '#FDF3EC', text: '#C47A3A' },
  document:    { bg: '#EBF1FB', text: '#1A5FA0' },
  care_feed:   { bg: '#F3EEE8', text: '#5C6D5F' },
  vital:       { bg: '#FEF9C3', text: '#854D0E' },
}

const TYPE_ORDER: SearchResultType[] = [
  'medication', 'appointment', 'document', 'care_feed', 'vital'
]

function getHref(result: SearchResult): string {
  const p = result.profile_id
  switch (result.result_type) {
    case 'medication':  return `/medications?profileId=${p}`
    case 'appointment': return `/appointments?profileId=${p}`
    case 'document':    return `/documents?profileId=${p}`
    case 'care_feed':   return `/care-feed?profileId=${p}`
    case 'vital':       return `/vitals?profileId=${p}`
    default:            return '/'
  }
}

function SearchResultCard({ result }: { result: SearchResult }) {
  const href = getHref(result)
  const colors = TYPE_COLORS[result.result_type]
  const label = TYPE_LABELS[result.result_type]
  const date = new Date(result.updated_at).toLocaleDateString(
    'en-US', { month: 'short', day: 'numeric', year: 'numeric' }
  )

  return (
    <a
      href={href}
      className="block rounded-2xl border border-[#E8E0D8] bg-white p-4 transition-all hover:border-[#7BAE8A] hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: colors.bg,
                color: colors.text,
              }}
            >
              {label}
            </span>
            <span className="truncate text-xs text-[#5C6D5F]">
              {result.profile_name}
            </span>
          </div>
          <p className="mt-1 truncate text-sm font-medium text-[#1A2E22]">
            {result.title}
          </p>
          {result.snippet && result.snippet !== result.title && (
            <p className="mt-0.5 line-clamp-2 text-xs text-[#5C6D5F]">
              {result.snippet}
            </p>
          )}
        </div>
        <span className="shrink-0 text-xs text-[#5C6D5F]">
          {date}
        </span>
      </div>
    </a>
  )
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q } = await searchParams
  const query = q?.trim() ?? ''

  if (!query || query.length < 2) {
    return (
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
        <div className="mx-auto max-w-2xl">
          <h1 className="font-display text-2xl text-[#1A2E22]">
            Search
          </h1>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            Enter at least 2 characters to search across 
            medications, appointments, documents, and more.
          </p>
        </div>
      </main>
    )
  }

  const { grouped, total, error } = await globalSearch(query)

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="font-display text-2xl text-[#1A2E22]">
            Search results
          </h1>
          <p className="mt-1 text-sm text-[#5C6D5F]">
            {error ? error : total === 0
              ? `No results for "${query}"`
              : `${total} result${total === 1 ? '' : 's'} 
                for "${query}"`
            }
          </p>
        </div>

        {!error && grouped && TYPE_ORDER
          .filter(type => (grouped[type]?.length ?? 0) > 0)
          .map(type => (
            <section key={type}>
              <h2 className="mb-3 text-xs font-semibold uppercase 
                tracking-wider text-[#5C6D5F]">
                {TYPE_LABELS[type]} ({grouped[type].length})
              </h2>
              <div className="space-y-2">
                {grouped[type].map(result => (
                  <SearchResultCard
                    key={result.id}
                    result={result}
                  />
                ))}
              </div>
            </section>
          ))
        }

        {!error && total === 0 && (
          <div className="rounded-2xl border border-[#E8E0D8] 
            bg-white p-8 text-center">
            <p className="text-sm text-[#5C6D5F]">
              No results found. Try different keywords or 
              check the spelling.
            </p>
          </div>
        )}
      </div>
    </main>
  )
}
