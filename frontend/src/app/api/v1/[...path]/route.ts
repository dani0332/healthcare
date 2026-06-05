import { NextRequest, NextResponse } from 'next/server';

const backendBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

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
