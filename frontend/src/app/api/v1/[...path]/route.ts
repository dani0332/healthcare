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
  const isHostedProduction = process.env.NODE_ENV === 'production' && process.env.VERCEL === '1';
  const allowLocal = !isHostedProduction;
  const directCandidates = [
    process.env.API_URL,
    process.env.BACKEND_URL,
    process.env.NEXT_PUBLIC_API_URL,
  ];

  for (const candidate of directCandidates) {
    const normalized = normalizeAbsoluteUrl(candidate, { allowLocal });
    if (normalized) {
      return normalized;
    }
  }

  if (allowLocal) {
    return 'http://localhost:4000/api/v1';
  }

  throw new Error(
    'Backend API URL is not configured for production. Set API_URL, BACKEND_URL, or NEXT_PUBLIC_API_URL to your deployed backend /api/v1 base URL.',
  );
}

const backendBaseUrl = resolveBackendBaseUrl();

function buildTargetUrl(request: NextRequest, path: string[]) {
  
  const url = new URL(backendBaseUrl);
  console.log(`Backend request URL: ${request.url}`);
  const cleanBasePath = url.pathname.replace(/\/$/, '');
  const joinedPath = path.map((segment) => encodeURIComponent(segment)).join('/');
  url.pathname = `${cleanBasePath}/${joinedPath}`;
  url.search = request.nextUrl.search;
  console.log(`Proxying request to: ${url.toString()}`);
  return url;
}

async function proxyRequest(request: NextRequest, path: string[]) {
  const targetUrl = buildTargetUrl(request, path);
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
