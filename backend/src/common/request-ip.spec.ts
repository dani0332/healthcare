import { Request } from 'express';
import { resolveClientIp } from './request-ip';

function requestWith(headers: Record<string, string | string[]>, ip?: string) {
  return { headers, ip } as unknown as Request;
}

/**
 * Which address gets recorded as the end user's.
 *
 * Both readers of this value are wrong in their own way when it drifts: the audit trail
 * answers "where did this come from" with a load balancer, and Turnstile checks its
 * `remoteip` against an address that never solved the challenge, failing legitimate
 * submissions for no visible reason.
 */
describe('resolveClientIp', () => {
  it('prefers the address Cloudflare reports', () => {
    const request = requestWith(
      {
        'cf-connecting-ip': '203.0.113.7',
        // What the chain of proxies accumulated. Cloudflare overwrites its own header on
        // every request, so it is the one that cannot be forged through Cloudflare.
        'x-forwarded-for': '198.51.100.1, 203.0.113.7, 10.0.0.5',
      },
      '10.0.0.5',
    );

    expect(resolveClientIp(request)).toBe('203.0.113.7');
  });

  it('takes the leftmost forwarded entry when Cloudflare has not set one', () => {
    const request = requestWith({ 'x-forwarded-for': '203.0.113.7, 10.0.0.4, 10.0.0.5' }, '10.0.0.5');

    // Each proxy appends, so the first entry is the client and the last is the nearest
    // proxy. Reading the rightmost is what records our own infrastructure.
    expect(resolveClientIp(request)).toBe('203.0.113.7');
  });

  it('falls back to the connection address when there are no proxy headers', () => {
    expect(resolveClientIp(requestWith({}, '203.0.113.7'))).toBe('203.0.113.7');
  });

  it('returns null when nothing identifies the caller', () => {
    // Null rather than a placeholder string: "unknown" in an IP column reads as an address
    // and would be indistinguishable from a real value in a query.
    expect(resolveClientIp(requestWith({}))).toBeNull();
  });

  it('strips the IPv4-mapped IPv6 prefix', () => {
    // Node reports this form on a dual-stack socket. Without normalising, one visitor
    // appears under two different addresses across entries.
    expect(resolveClientIp(requestWith({}, '::ffff:203.0.113.7'))).toBe('203.0.113.7');
    expect(resolveClientIp(requestWith({ 'cf-connecting-ip': '::ffff:203.0.113.7' }))).toBe('203.0.113.7');
  });

  it('handles a header arriving as an array', () => {
    expect(resolveClientIp(requestWith({ 'cf-connecting-ip': ['203.0.113.7', '198.51.100.1'] }))).toBe('203.0.113.7');
  });

  it('ignores an empty or whitespace-only header', () => {
    const request = requestWith({ 'cf-connecting-ip': '   ', 'x-forwarded-for': '203.0.113.7' }, '10.0.0.5');

    expect(resolveClientIp(request)).toBe('203.0.113.7');
  });

  it('keeps an IPv6 client address intact', () => {
    expect(resolveClientIp(requestWith({ 'cf-connecting-ip': '2001:db8::1' }))).toBe('2001:db8::1');
  });
});
