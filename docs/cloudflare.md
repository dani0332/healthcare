# Cloudflare

How Cloudflare sits in front of Welluna, what the application does with it, and what has to
be true in the Cloudflare dashboard for both to work. Written after a review of the
integration; the findings are in the last section.

## The request path

```
Browser
  └─ Cloudflare (DNS, TLS, WAF, Turnstile)
       └─ AWS Application Load Balancer
            └─ Next.js (frontend container)
                 └─ /api/v1/* proxy  ──►  NestJS (backend container)
```

Two things follow from this shape and are easy to get wrong:

- **The browser never talks to the backend directly.** Every API call goes to the Next.js
  app at `/api/v1/*`, which forwards it on (`frontend/src/app/api/v1/[...path]/route.ts`).
  A backend route outside the `api/v1` prefix has no public path to it at all — which is
  exactly how the Stripe webhook was unreachable for a while: Stripe posted to
  `/api/v1/subscriptions/webhook`, Nest had it mapped at `/subscriptions/webhook`, and every
  delivery 404'd while payments succeeded.
- **The client's IP address arrives in a header, not on the socket.** By the time a request
  reaches the backend there are three hops in front of it. See *Client IP* below.

## Turnstile

Cloudflare Turnstile protects the two forms a stranger can submit:

| Form | Endpoint | Where it is verified |
| --- | --- | --- |
| Waitlist sign-up | `POST /api/v1/waitlist` | `WaitlistService.verifyTurnstile` |
| Public well-wish | `POST /api/v1/care-feed/well-wishes` | `CareFeedService` |

Both verify server-side against `https://challenges.cloudflare.com/turnstile/v0/siteverify`
before writing anything, so a bot never creates a row. Both send `remoteip`, which Cloudflare
checks against the address that solved the challenge — so a wrong client IP makes *legitimate*
submissions fail verification. That is one of the reasons the client IP matters (below).

### Keys

| Variable | Side | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | frontend | Public. Rendered into the widget. |
| `TURNSTILE_SECRET_KEY` | backend | Secret. Only ever used server-side. |

A missing secret makes the waitlist return `503` rather than silently accepting unverified
submissions. A missing site key means no widget renders, so the form cannot be completed —
if the widget is absent on an environment, check the site key first.

Sign-in and registration are **not** behind Turnstile. They are rate limited instead
(`backend/src/main.ts`), because a challenge on every sign-in attempt costs every honest user
a puzzle to stop an attacker who can afford to solve them.

## Client IP

`request.ip` is Express's view after one trusted proxy hop (`trust proxy: 1`). With
Cloudflare, the load balancer, and the Next.js proxy in front, which address that resolves to
depends on how many proxies appended to `X-Forwarded-For` — a deployment detail. One extra
hop in front of the API and every audit entry starts recording a load balancer.

`backend/src/common/request-ip.ts` resolves it in one place, preferring `CF-Connecting-IP`,
then the leftmost `X-Forwarded-For` entry, then the connection. Every audit context, the
Turnstile `remoteip`, and the rate limiter's bucket key go through it.

**This depends on a network control.** `CF-Connecting-IP` cannot be forged *through*
Cloudflare, because Cloudflare overwrites it on every request. It can be forged by anything
that reaches the origin directly. So:

> The load balancer's security group must accept inbound 80/443 **only from Cloudflare's
> published IP ranges** (<https://www.cloudflare.com/ips/>).

Until it does, the header is as trustworthy as `X-Forwarded-For` already was — no worse, but
the guarantee above is not yet real. This is the one item in this document that cannot be
fixed in application code.

## Dashboard settings to verify

Checked against what the application assumes:

- **SSL/TLS mode: Full (strict).** "Flexible" would terminate TLS at Cloudflare and talk to
  the origin over plain HTTP; the auth cookies are `Secure` and would be dropped.
- **Always Use HTTPS: on.**
- **Proxy status: Proxied (orange cloud)** on the app hostnames. Grey-cloud means requests
  bypass Cloudflare entirely, so Turnstile, the WAF, and `CF-Connecting-IP` all stop
  applying while the site still appears to work.
- **Caching.** `/api/v1/*` must never be cached. Authenticated JSON served from a shared
  cache is a cross-account data leak. The default rules do not cache these responses because
  they carry `Set-Cookie` and no-store, but a broad "Cache Everything" page rule would
  override that — if one exists, exclude `/api/*` explicitly.
- **WAF.** Watch for false positives on `POST /api/v1/documents/upload` (multipart) and on
  the Stripe webhook path. A WAF block returns Cloudflare's own HTML error page, which
  Stripe records as a failed delivery and retries for three days.
- **Rate limiting rules.** If any are configured at the edge, note that the application rate
  limits sign-in separately; edge rules should sit above those numbers, not below them, or
  the edge will mask application behaviour that the logs explain.

## Routes that must work through Cloudflare

Worth checking after any DNS, WAF, or caching change, because each one fails in a way that is
not obvious from the home page:

| Route | Why it is easy to miss |
| --- | --- |
| `POST /api/v1/auth/login` | Sets auth cookies. Breaks if TLS mode is Flexible. |
| `POST /api/v1/auth/register` | Rate limited by client IP. |
| `POST /api/v1/auth/resend-verification` | Same, with a 60-second cooldown. |
| `POST /api/v1/waitlist` | Turnstile. Fails if the site key or secret is missing. |
| `POST /api/v1/subscriptions/webhook` | Stripe. Must not be cached, challenged, or redirected. |
| `GET /emergency/<token>` | Public LunaTag page, reached by people with no account. |
| `GET /api/v1/documents/:id/download` | Streams private files; must not be cached. |

## Review findings

What this review changed, and what it did not:

1. **The rate limiter could be evaded.** It keyed its buckets on the leftmost
   `X-Forwarded-For` entry. Cloudflare *appends* to that header rather than replacing it, so
   a client sending its own `X-Forwarded-For: 1.2.3.4` arrived as `1.2.3.4, <real address>`
   and the leftmost entry was whatever they chose — a fresh bucket on every request.
   Now resolved through `CF-Connecting-IP`, which a client cannot set. **Fixed.**
2. **The audit trail recorded whatever `trust proxy: 1` resolved to.** Correct only for the
   current number of hops, and silently wrong if that changes. Now resolved in one place.
   **Fixed.**
3. **Turnstile's `remoteip` had the same problem**, and a wrong value there fails honest
   submissions rather than bot ones. **Fixed** by the same change.
4. **Origin access is not restricted to Cloudflare ranges.** This is the finding that cannot
   be fixed in code, and it is what the first three depend on to be airtight. **Open — needs
   a security-group change.**
