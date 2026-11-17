import { Request } from 'express';

/**
 * The end user's IP address, as best it can be known behind Cloudflare.
 *
 * ## Why `request.ip` is not enough
 *
 * In production a request reaches this process through several hops: Cloudflare, then the
 * load balancer, then the Next.js app — whose `/api/v1/*` proxy forwards the request on,
 * copying the inbound headers but adding no hop of its own. Express is configured with
 * `trust proxy: 1`, which makes `request.ip` the *second from the right* in
 * `X-Forwarded-For`. Whether that is the end user depends entirely on how many proxies
 * appended to the header, which is a deployment detail, not a code one. One extra hop in
 * front of the API and every audit entry silently starts recording a load balancer.
 *
 * Two things read this value and are wrong in different ways when it drifts:
 *
 * - **The audit trail.** "Which address did this come from" is the question asked when an
 *   account is disputed, and an answer of "our own load balancer" is no answer.
 * - **Turnstile.** The `remoteip` sent to `siteverify` is checked against the address that
 *   solved the challenge. Send a proxy's address and legitimate submissions start failing
 *   verification for no visible reason.
 *
 * ## What is trusted, and why
 *
 * `CF-Connecting-IP` first. Cloudflare sets it on every request and overwrites anything a
 * client sent, so it cannot be spoofed *through* Cloudflare — only by reaching the origin
 * directly. That is a network control, not a code one: the origin must accept traffic only
 * from Cloudflare's ranges (see `docs/cloudflare.md`). Until it does, this header is exactly
 * as trustworthy as `X-Forwarded-For` already was, and more accurate.
 *
 * Then the leftmost `X-Forwarded-For` entry, which is the original client as the first proxy
 * saw it, and finally Express's own view.
 */
export function resolveClientIp(request: Request): string | null {
  const cloudflareIp = firstHeaderValue(request.headers['cf-connecting-ip']);
  if (cloudflareIp) return cloudflareIp;

  // Leftmost, not rightmost: each proxy appends, so the first entry is the client. It is
  // also the one a client could have forged, which is why Cloudflare's header is preferred.
  const forwardedFor = firstHeaderValue(request.headers['x-forwarded-for']);
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return normalize(first);
  }

  return request.ip ? normalize(request.ip) : null;
}

function firstHeaderValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0]?.trim() ? normalize(value[0].trim()) : null;
  const trimmed = value?.trim();
  return trimmed ? normalize(trimmed) : null;
}

/**
 * Strips the IPv4-mapped IPv6 prefix Node adds on a dual-stack socket, so the same visitor
 * is not recorded as `1.2.3.4` in one entry and `::ffff:1.2.3.4` in the next.
 */
function normalize(value: string) {
  return value.startsWith('::ffff:') ? value.slice(7) : value;
}
