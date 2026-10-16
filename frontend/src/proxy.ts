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
    `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com${isDevelopment ? " http: 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    `connect-src 'self' https: wss:${isDevelopment ? ' http: ws:' : ''}`,
    "frame-src 'self' https://challenges.cloudflare.com",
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
 * Paths the locale router must not touch.
 *
 * The admin console, the authenticated app, and the API are English-only — only the public
 * marketing site is translated. Without this list, `/admin` would be read as a locale
 * segment and `/es/dashboard` would become a real URL for a page that has no Spanish.
 */
const NON_LOCALISED_PREFIXES = [
  '/admin',
  '/api',
  '/auth',
  '/accept-invite',
  '/emergency',
  '/circle',
  '/login',
  '/signup',
  '/mfa',
  '/forgot-password',
  '/reset-password',
  ...protectedPrefixes,
];

function isLocalisedPath(pathname: string) {
  return !matchesPrefix(pathname, NON_LOCALISED_PREFIXES);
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
