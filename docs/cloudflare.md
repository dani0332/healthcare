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

> Nothing may reach the application except through Cloudflare, and the load balancers'
> security groups must accept inbound 80/443 **only from Cloudflare's published IP ranges**
> (<https://www.cloudflare.com/ips/>).

The first half of that is now true; the second is not yet. See *Origin exposure* below.

## Origin exposure

### What was found, 27 October 2026

Worse than this document originally recorded. Both clusters ran their tasks with
`assignPublicIp: ENABLED` in the shared security group `wellunacare-ecs-sg`
(`sg-0c7083b0c32760eec`), whose ingress included `IpProtocol: -1` from `0.0.0.0/0` — every
protocol, every port, from anywhere. The containers were therefore on the public internet
directly, with the load balancer and Cloudflare both bypassable.

Verified rather than inferred:

```
curl http://100.24.120.244:4000/api/v1/health
{"status":"ok","environment":"production", ...}
```

That is the production API answering a request that never touched Cloudflare. Staging's
frontend answered the same way on `:3000` and accepted a forged `CF-Connecting-IP`.

### What was changed

1. Added explicit ingress on 3000/4000 from each load balancer's security group, so
   ALB-to-task traffic no longer depended on the blanket rule. Additive, no interruption.
2. Revoked `sgr-07d1625aba2fdfae1` (`-1` from `0.0.0.0/0`) and `sgr-0e93cb10045ae87e8`
   (443 from `0.0.0.0/0`).
3. Re-added 80/443 from `0.0.0.0/0` as `sgr-00797490b01fbb945` and its pair.

Step 3 was needed because the **staging ALB shares this security group with the tasks**, so
revoking 443 took the load balancer's own public ingress with it and staging was down for
about four minutes. Production was unaffected only because its ALB has a separate group.
Re-adding 80/443 is safe as it stands — the tasks listen on 3000 and 4000, so nothing accepts
a connection on those ports — but it is the reason the staging ALB wants its own group.

Confirmed afterwards: both direct addresses stopped answering, and both sites serve.

### Still open

- **Neither ALB is restricted to Cloudflare's ranges.** This is the original finding and is
  now the one that matters. Check the DNS records are proxied (orange cloud) first — a
  grey-clouded record would break the moment the ranges are applied.
- **The staging ALB and the tasks share a security group.** Giving the ALB its own is the
  clean fix and can be done additively.
- **`assignPublicIp: ENABLED` on every service.** The tasks no longer accept inbound traffic,
  so this is no longer an exposure, but moving them to private subnets is the better shape.
  It needs a NAT gateway first, or they lose outbound access and ECR pulls, S3, SendGrid and
  Stripe all break. That is infrastructure work with a cost implication, not a toggle.

## Dashboard settings to verify

Checked against what the application assumes:

- **SSL/TLS mode: Full (strict).** "Flexible" would terminate TLS at Cloudflare and talk to
  the origin over plain HTTP; the auth cookies are `Secure` and would be dropped.
- **Always Use HTTPS: currently OFF.** Checked on 27 October: `http://www.getwelluna.com/`
  returns a JSON 404 rather than a redirect, and the response carries the backend's Helmet
  headers — so plain HTTP reaches the origin and lands on the API. HSTS covers returning
  browsers; a first-time visitor typing the bare domain does not get the site. One toggle,
  under SSL/TLS > Edge Certificates, on both zones.
- **Proxy status: Proxied (orange cloud)** on the app hostnames. Grey-cloud means requests
  bypass Cloudflare entirely, so Turnstile, the WAF, and `CF-Connecting-IP` all stop
  applying while the site still appears to work.
- **Caching.** `/api/v1/*` must never be cached. Authenticated JSON served from a shared
  cache is a cross-account data leak. This document used to claim the responses were safe
  because they carried `Set-Cookie` and no-store. Checked on 27 October: they carried **no
  cache header at all**, and were spared only because Cloudflare does not cache an
  unrecognised path by default — a property of the edge configuration, not an instruction
  from us. The API now sends `Cache-Control: no-store` on every response, so a broad "Cache
  Everything" rule can no longer override it. Still worth excluding `/api/*` explicitly if
  such a rule exists.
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
4. **The origin was reachable directly, bypassing Cloudflare entirely.** Not merely
   unrestricted ranges: the task containers themselves sat on the public internet with every
   port open, which is what findings 1-3 depend on *not* being true. Demonstrated against the
   live production API. **Partly closed** on 27 October — the containers no longer accept
   inbound traffic. Restricting the load balancers to Cloudflare's ranges is still open. See
   *Origin exposure*.
