# Moving the app to `app.getwelluna.com`

Written for: whoever holds the Cloudflare and AWS credentials for Welluna.

Today the marketing site and the signed-in application share one hostname,
`www.getwelluna.com`. The request is for the application to live at
`app.getwelluna.com`, so that signing in on production lands there.

The code is ready for this. Everything below is account work — DNS records, a certificate,
and three environment variables — and none of it needs a deploy except the last step.

## Where it stands, 11 November 2026

Checked from outside, against production:

- **DNS: done.** `app.getwelluna.com` resolves to the same Cloudflare addresses as
  `www.getwelluna.com`.
- **Certificate: done.** `https://app.getwelluna.com` serves with a clean chain — curl
  verifies it without complaint.
- **It already reaches production.** `https://app.getwelluna.com/api/v1/health` answers
  `{"status":"ok","environment":"production"}`.
- **Step 3 onwards is outstanding.** The hostname currently serves the marketing home page
  at `/`, because the application still believes it lives at `www`. Nothing in the account
  tells it otherwise yet.

So steps 1 and 2 below are already satisfied and can be read as confirmation rather than
work. What is left is the environment variables, the redirect rule, and the Stripe URLs.

**Is downtime expected? No.** Both hostnames already point at the same stack, and
`FRONTEND_URL` takes a list, so `www` keeps working throughout — the step that changes
anything is an ordinary rolling ECS deployment, the same as any other release. The one thing
that can log people out is `JWT_COOKIE_DOMAIN`: if it is host-scoped to `www`, anybody with a
live session has to sign in once at `app`. Setting it to `.getwelluna.com` before the
cutover avoids even that.

**When can it be scheduled?** Any time, with two provisos: do it when somebody can watch the
Stripe webhook deliveries for an hour afterwards, and not in the same deploy as the pending
database migrations — if something needs backing out, one change at a time is the difference
between a rollback and an investigation.

The code side was re-verified on 11 November against a running stack: with `FRONTEND_URL`
holding two hostnames, the links in outgoing email are built from the first, the API answers
both origins, and an origin that is not on the list is refused.

## What changed in the code

- `FRONTEND_URL` may now hold a comma-separated list. The **first** entry is canonical: it
  is what goes into the links in verification, invitation and reminder emails. The rest are
  additional origins the API will answer.
- `ALLOWED_ORIGINS` is a new optional setting that adds origins without moving the canonical
  one. Use whichever of the two reads more clearly; they end up in the same place.
- The frontend's `metadataBase` follows `NEXT_PUBLIC_APP_URL` instead of being hardcoded, so
  canonical and Open Graph URLs move with the app.

Both origins working at once is the point. Bookmarks, emails already sent, and the Stripe
webhook all keep pointing at the old hostname for a while, and a cutover that only accepts
the new one breaks every one of them.

## Order of work

Remember the inverted naming: **`wellunacare-dev-*` is staging and `wellunacare-staging-*`
is production.** Every production step below means the resources named `staging`.

### 1. DNS

In Cloudflare, on the `getwelluna.com` zone, add a record for `app` pointing at the same
target as `www`, **proxied (orange cloud)**. Grey-cloud means requests bypass Cloudflare
entirely and Turnstile, the WAF and `CF-Connecting-IP` all stop applying while the site
still appears to work.

### 2. Certificate

Cloudflare's universal certificate covers `*.getwelluna.com`, so the edge is already
covered. The origin certificate on the load balancer needs `app.getwelluna.com` as well —
check the ACM certificate attached to the production listener and reissue or add the name if
it is listed explicitly rather than as a wildcard. SSL/TLS mode stays **Full (strict)**;
"Flexible" would terminate TLS at Cloudflare and talk to the origin over plain HTTP, and the
auth cookies are `Secure` and would be dropped.

### 3. Environment variables, backend (production task definition)

```
FRONTEND_URL=https://app.getwelluna.com,https://www.getwelluna.com
```

The canonical URL moves to `app`, and `www` keeps working. Emails switch to the new
hostname on the next task restart.

If `JWT_COOKIE_DOMAIN` is set to `www.getwelluna.com`, change it to `.getwelluna.com` so the
session cookie is valid on both hostnames. If it is unset, the cookie is host-only and
somebody signed in at `www` will have to sign in again at `app` — acceptable, but say so
rather than letting it surprise anyone.

### 4. Environment variables, frontend (production task definition)

```
NEXT_PUBLIC_APP_URL=https://app.getwelluna.com
NEXT_PUBLIC_API_URL=https://app.getwelluna.com/api/v1
```

### 5. Redirect the old hostname

Once `app.getwelluna.com` serves the application, add a Cloudflare redirect rule sending
`www.getwelluna.com/dashboard` and the other signed-in paths to the same path on `app`. Do
not redirect the marketing pages, and do not redirect `/api/v1/*` — the Stripe webhook is
registered against the old hostname and a redirect is not something a webhook follows.

### 6. Stripe

In the Stripe dashboard, update the production webhook endpoint and the portal return URL to
`https://app.getwelluna.com/...` (`docs/stripe-setup.md` lists both). Leave the old endpoint
enabled until the new one has taken live traffic.

## Checking it worked

1. `https://app.getwelluna.com` serves the application and the padlock is clean.
2. Sign in there. The dashboard loads and the network tab shows no CORS failure.
3. Sign in at `https://www.getwelluna.com` as well — it must still work throughout.
4. Trigger a password reset and read the email: the link points at `app.getwelluna.com`.
5. `curl -I https://app.getwelluna.com/api/v1/health` returns 200.
6. Make a test payment on staging and confirm the webhook is received.
