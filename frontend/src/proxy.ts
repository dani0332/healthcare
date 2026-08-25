import { NextResponse, type NextRequest } from 'next/server';
import { hasAuthCookie } from '@/lib/session';
import { authRoutes } from '@/lib/routes';

const protectedPrefixes = [
  '/dashboard',
  '/admin/dashboard',
  '/settings',
  '/audit-log',
  '/circle',
  '/profiles',
  '/medications',
  '/vitals',
  '/appointments',
  '/care-feed',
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
];

function isProtectedPath(pathname: string) {
  return protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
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

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthenticated = hasAuthCookie(request.cookies);
  const nonce = createNonce();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', createContentSecurityPolicy(nonce));

  if (isProtectedPath(pathname) && !isAuthenticated) {
    const loginPath = pathname.startsWith('/admin') ? authRoutes.adminLogin : authRoutes.userLogin;
    const loginUrl = new URL(loginPath, request.url);
    const returnTarget = `${pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set('returnTo', returnTarget);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
    response.headers.set('x-nonce', nonce);
    return response;
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
  response.headers.set('x-nonce', nonce);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
};
