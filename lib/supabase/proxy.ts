import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { CURRENT_TERMS_VERSION } from '@/lib/terms-version'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname
  const isPublicRoute =
    pathname === '/' ||
    pathname === '/welcome' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname.startsWith('/pricing') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/hipaa') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/baa') ||
    pathname.startsWith('/security') ||
    pathname.startsWith('/accessibility') ||
    pathname.startsWith('/circle/') ||
    pathname.startsWith('/auth/callback') ||
    // Emergency card: public endpoint secured by high-entropy
    // token stored in qr_visibility.emergency_token.
    // Raw profileId is never exposed in the URL.
    pathname.startsWith('/api/emergency')

  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user) {
    const isTermsExempt =
      pathname === '/terms/accept' ||
      pathname === '/terms' ||
      pathname === '/forgot-password' ||
      pathname === '/reset-password' ||
      pathname.startsWith('/api/') ||
      pathname === '/login' ||
      pathname === '/signup' ||
      pathname === '/welcome' ||
      pathname === '/mfa' ||
      pathname.startsWith('/onboarding') ||
      isPublicRoute

    if (!isTermsExempt) {
      const { data: acceptance } = await supabase
        .from('terms_acceptances')
        .select('id')
        .eq('user_id', user.id)
        .eq('terms_version', CURRENT_TERMS_VERSION)
        .maybeSingle()

      if (!acceptance) {
        return NextResponse.redirect(
          new URL('/terms/accept', request.url)
        )
      }
    }
  }

  return supabaseResponse
}