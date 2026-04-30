'use server'

import { createClient } from '@/lib/supabase/server'
import { logAuditEvent } from '@/lib/audit-log'

export type SearchResultType = 
  'medication' | 'appointment' | 'document' | 'care_feed' | 'vital'

export type SearchResult = {
  id: string
  result_type: SearchResultType
  title: string
  snippet: string
  profile_id: string
  profile_name: string
  updated_at: string
  rank: number
}

export type SearchResponse = {
  results?: SearchResult[]
  grouped?: Record<string, SearchResult[]>
  total?: number
  error?: string
  query?: string
}

const TYPE_ORDER: SearchResultType[] = [
  'medication', 'appointment', 'document', 'care_feed', 'vital'
]

const MAX_QUERY_LENGTH = 100
const MIN_QUERY_LENGTH = 2
const RESULT_LIMIT = 50

export async function globalSearch(
  query: string
): Promise<SearchResponse> {
  const trimmed = query.trim()

  if (trimmed.length < MIN_QUERY_LENGTH) {
    return { error: 'Search query must be at least 2 characters.' }
  }
  if (trimmed.length > MAX_QUERY_LENGTH) {
    return { error: 'Search query is too long.' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data, error } = await supabase.rpc('search_all', {
    search_query: trimmed,
    p_user_id: user.id,
    result_limit: RESULT_LIMIT,
  })

  if (error) {
    console.error('Search error:', error.message)
    return { error: 'Search failed. Please try again.' }
  }

  const results = (data ?? []) as SearchResult[]

  const grouped = TYPE_ORDER.reduce<Record<string, SearchResult[]>>(
    (acc, type) => {
      const typeResults = results.filter(r => r.result_type === type)
      if (typeResults.length > 0) acc[type] = typeResults
      return acc
    },
    {}
  )

  await logAuditEvent({
    action: 'search',
    resourceType: 'profile',
    metadata: {
      query: trimmed,
      resultCount: results.length,
    },
  })

  return {
    results,
    grouped,
    total: results.length,
    query: trimmed,
  }
}
