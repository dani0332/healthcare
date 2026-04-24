import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

const FDA_BASE = 'https://api.fda.gov/drug'
const ALLOWED_ENDPOINTS = ['ndc.json', 'label.json'] as const
type AllowedEndpoint = typeof ALLOWED_ENDPOINTS[number]

function isAllowedEndpoint(s: string): s is AllowedEndpoint {
  return (ALLOWED_ENDPOINTS as readonly string[]).includes(s)
}

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const endpoint = searchParams.get('endpoint') ?? ''
  const search = searchParams.get('search') ?? ''
  const limit = Math.min(Number(searchParams.get('limit') ?? '8'), 20)

  if (!isAllowedEndpoint(endpoint)) {
    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  }
  if (!search.trim()) {
    return NextResponse.json({ error: 'Search query required' }, { status: 400 })
  }

  try {
    const url = new URL(`${FDA_BASE}/${endpoint}`)
    url.searchParams.set('search', search)
    url.searchParams.set('limit', String(limit))

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'KinCare/1.0' },
      next: { revalidate: 3600 },
    })

    if (res.status === 404) {
      return NextResponse.json({ results: [] })
    }
    if (!res.ok) {
      return NextResponse.json({ error: 'FDA API error' }, { status: 502 })
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (err) {
    console.error('FDA proxy error:', err)
    return NextResponse.json({ error: 'Failed to reach FDA API' }, { status: 502 })
  }
}
