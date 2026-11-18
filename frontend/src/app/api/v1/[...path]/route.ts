import { NextRequest, NextResponse } from 'next/server';

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

function isLocalUrl(value: string) {
  return /\/\/(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/i.test(value);
}

function normalizeAbsoluteUrl(value: string | undefined, options?: { allowLocal?: boolean }) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (options?.allowLocal === false && isLocalUrl(candidate)) {
    return '';
  }

  try {
    return trimTrailingSlash(new URL(candidate).toString());
  } catch {
    return '';
  }
}

function resolveBackendBaseUrl() {
  const directCandidates = [
    process.env.BACKEND_API_URL,
    process.env.NEXT_PUBLIC_API_URL,
  ].filter(Boolean);

  for (const candidate of directCandidates) {
    const normalized = normalizeAbsoluteUrl(candidate, { allowLocal: process.env.NODE_ENV !== 'production' });
    if (normalized) {
      return normalized;
    }
  }

  throw new Error(
    'Backend API URL is not configured. Set BACKEND_API_URL or NEXT_PUBLIC_API_URL to the backend /api/v1 base URL.',
  );
}

function buildTargetUrl(request: NextRequest, path: string[]) {
  const backendBaseUrl = resolveBackendBaseUrl();
  const url = new URL(backendBaseUrl);
  const cleanBasePath = url.pathname.replace(/\/$/, '');
  const joinedPath = path.map((segment) => encodeURIComponent(segment)).join('/');
  url.pathname = `${cleanBasePath}/${joinedPath}`;
  url.search = request.nextUrl.search;
  return url;
}

async function proxyRequest(request: NextRequest, path: string[]) {
  const targetUrl = buildTargetUrl(request, path);
  /*
    The caller's headers are forwarded as they are, user-agent included, because the backend
    writes it into the audit log and a proxy that rewrites it would make every entry read
    "Welluna-SSR/1.0" instead of naming the device somebody actually used.

    That has a consequence worth knowing. Deployed, this app sits behind Cloudflare, and a
    request carrying a browser user-agent from an ECS task is the exact signature its bot
    protection blocks — see `lib/ssr-fetch.ts`. Today it does not bite, because the load
    balancer sends `/api/*` straight to the backend and this route never runs in production.
    If that routing ever changes so that API traffic comes through here, this proxy will
    start collecting 403s from Cloudflare, and the fix is a network one — give the task a
    path to the backend that does not leave the VPC — not another user-agent.
  */
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');
  headers.delete('expect');
  headers.delete('connection');
  headers.delete('transfer-encoding');

  const init: RequestInit = {
    method: request.method,
    headers,
    credentials: 'include',
  };

  if (!['GET', 'HEAD'].includes(request.method)) {
    init.body = Buffer.from(await request.arrayBuffer());
  }

  const response = await fetch(targetUrl, init);
  const body = await response.arrayBuffer();
  const nextResponse = new NextResponse(body, {
    status: response.status,
    statusText: response.statusText,
  });

  const hopByHopHeaders = new Set([
    'connection',
    'content-encoding',
    'content-length',
    'transfer-encoding',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'te',
    'trailer',
    'upgrade',
  ]);

  response.headers.forEach((value, key) => {
    if (!hopByHopHeaders.has(key.toLowerCase()) && key.toLowerCase() !== 'set-cookie') {
      nextResponse.headers.set(key, value);
    }
  });

  const responseWithCookies = response.headers as Headers & { getSetCookie?: () => string[] };
  const setCookies = responseWithCookies.getSetCookie?.() ?? [];

  if (setCookies.length > 0) {
    for (const cookie of setCookies) {
      nextResponse.headers.append('set-cookie', cookie);
    }
  } else {
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) {
      nextResponse.headers.append('set-cookie', setCookie);
    }
  }

  return nextResponse;
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function OPTIONS(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}
