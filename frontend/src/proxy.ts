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

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const isAuthenticated = hasAuthCookie(request.cookies);

  if (isProtectedPath(pathname) && !isAuthenticated) {
    const loginPath = pathname.startsWith('/admin') ? authRoutes.adminLogin : authRoutes.userLogin;
    const loginUrl = new URL(loginPath, request.url);
    const returnTarget = `${pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set('returnTo', returnTarget);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
};
