import { NextResponse, type NextRequest } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { hasAdminAuthCookie, hasAuthCookie } from '@/lib/session';
import { authRoutes } from '@/lib/routes';
import { routing } from '@/i18n/routing';

/**
 * Admin routes are gated on the admin cookie, and are deliberately NOT in
 * `protectedPrefixes` — an end-user session must not open an admin page. `/admin` itself is
 * excluded so the login screen stays reachable.
 */
const adminProtectedPrefixes = ['/admin/dashboard', '/admin/access', '/admin/users', '/admin/audit'];

const protectedPrefixes = [
  '/dashboard',
  '/settings',
  '/audit-log',
  '/circle',
  '/profiles',
  '/medications',
  '/vitals',
  '/appointments',
  '/care-feed',
  '/messages',
  '/documents',
  '/resources',
  '/care-feed',
  '/checkin',
  '/symptoms',
  '/bills',
  '/contacts',
  '/todos',
  '/preventive-care',
  '/qr-card',
  '/report',
  '/search',
  '/ask',
  '/profile',
  '/onboarding',
  '/invite-caregiver',
];

function matchesPrefix(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isProtectedPath(pathname: string) {
  return matchesPrefix(pathname, protectedPrefixes);
}

function isAdminProtectedPath(pathname: string) {
  return matchesPrefix(pathname, adminProtectedPrefixes);
}

function createNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

function createContentSecurityPolicy(nonce: string) {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    // js.stripe.com is allow-listed by host rather than carried on the nonce: the embedded
    // checkout component injects the tag itself at runtime, so there is no server render to
    // attach a nonce to. Stripe also refuses to run from a copy, so self-hosting it is not
    // an option — the host has to be trusted directly.
    `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com https://js.stripe.com${isDevelopment ? " http: 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    // api.stripe.com is already covered by the blanket `https:` below, but named explicitly
    // so that tightening this directive later cannot silently break payments.
    `connect-src 'self' https://api.stripe.com https: wss:${isDevelopment ? ' http: ws:' : ''}`,
    // Embedded checkout renders inside a Stripe iframe, and 3-D Secure challenges come back
    // through hooks.stripe.com. Allowing the script without these gets a blank payment box.
    "frame-src 'self' https://challenges.cloudflare.com https://js.stripe.com https://hooks.stripe.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ];

  if (!isDevelopment) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

const intlMiddleware = createIntlMiddleware(routing);

/**
 * The only paths the locale router may touch.
 *
 * An allow-list, not an exclusion list. The first version listed what to *skip* and derived
 * it from `protectedPrefixes`, which silently missed `/checkout` — that route is not in that
 * array, so the locale router claimed it, rewrote it to a page that does not exist under
 * `[locale]`, and served a 404 on the paid checkout page.
 *
 * Inverting it makes the failure mode safe. Anything not listed here is left alone, so a new
 * route is never swallowed. Forgetting to add a genuinely public page means it renders in
 * English only — visibly wrong, trivially fixed — instead of disappearing.
 *
 * These mirror the directories under `app/[locale]/(public)`. They have to stay in step:
 * a page added there and not added here simply never serves Spanish.
 */
const LOCALISED_PATHS = [
  '/',
  '/about',
  '/accessibility',
  '/baa',
  '/careers',
  '/hipaa',
  '/pricing',
  '/privacy',
  '/security',
  '/terms',
];

/** Strips a leading `/es` so `/es/pricing` is matched as `/pricing`. */
function withoutLocalePrefix(pathname: string) {
  for (const locale of routing.locales) {
    if (pathname === `/${locale}`) return '/';
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

function isLocalisedPath(pathname: string) {
  const path = withoutLocalePrefix(pathname);
  return LOCALISED_PATHS.some((allowed) => path === allowed || (allowed !== '/' && path.startsWith(`${allowed}/`)));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthenticated = hasAuthCookie(request.cookies);
  const isAdminAuthenticated = hasAdminAuthCookie(request.cookies);
  const nonce = createNonce();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', createContentSecurityPolicy(nonce));

  const needsAdminRedirect = isAdminProtectedPath(pathname) && !isAdminAuthenticated;
  const needsUserRedirect = isProtectedPath(pathname) && !isAuthenticated;

  if (needsAdminRedirect || needsUserRedirect) {
    const loginPath = needsAdminRedirect ? authRoutes.adminLogin : authRoutes.userLogin;
    const loginUrl = new URL(loginPath, request.url);
    const returnTarget = `${pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set('returnTo', returnTarget);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
    response.headers.set('x-nonce', nonce);
    return response;
  }

  // The locale router runs only after the auth redirects above, so a signed-out visitor
  // hitting a protected page is still sent to login rather than being rewritten first.
  //
  // Its response is reused rather than discarded — it carries the rewrite to `/en/...` and
  // the `NEXT_LOCALE` cookie — and the CSP headers are set on top. Returning a fresh
  // `NextResponse.next()` here instead would drop both and leave every English URL 404ing.
  const response = isLocalisedPath(pathname)
    ? intlMiddleware(request)
    : NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
  response.headers.set('x-nonce', nonce);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|images).*)'],
};
