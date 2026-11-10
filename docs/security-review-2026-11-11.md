# Security review — 11 November 2026

Written for: the Welluna team and the client working through the 10 November fix list, item 7.

Every check below was run against a full stack — Postgres, the NestJS API, the Next.js app
and an S3-compatible object store — with real accounts: an account holder, a caregiver
invited into their care circle as a Viewer, and an unrelated signed-in stranger. **"Pass"
means the behaviour was observed**, not that the code looked right. The script is
`t7-security.mjs`; point `API` and `BASE` at any environment to re-run it.

This supersedes `security-review-2026-11-10.md`, which covered the same ground with five
fewer areas. Two things found here were fixed in the same pass and are listed at the end.

## Access control — changing an id in the URL or the API

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | A signed-in stranger cannot read another family's care profile | **Pass** | `GET /profiles/{other}` → 404 |
| 2 | …nor edit it | **Pass** | `PATCH /profiles/{other}` → 404 |
| 3 | …nor read its vitals | **Pass** | `GET /vitals?profileId={other}` → 404 |
| 4 | …nor list its documents | **Pass** | `GET /documents?profileId={other}` → 404 |
| 5 | …nor read its LunaTag settings | **Pass** | `GET /qr/{other}/visibility` → 404 |
| 6 | …nor change its LunaTag details | **Pass** | `PATCH /qr/{other}/settings` → 404 |
| 7 | No session gets nothing | **Pass** | → 401 |

404 rather than 403 on all of these is deliberate: a 403 would confirm that the id exists.

## Role permissions, at the API

| # | Check | Result | Evidence |
|---|---|---|---|
| 8 | A Viewer can read the profile they were invited to | **Pass** | → 200 |
| 9 | A Viewer cannot edit it | **Pass** | `PATCH /profiles/{id}` → 403 |
| 10 | A Viewer cannot invite others | **Pass** | `POST /circle/invite` → 403 |
| 11 | A Viewer cannot delete the profile | **Pass** | `DELETE /profiles/{id}` → refused |
| 12 | A Viewer cannot change the LunaTag | **Pass** | `PATCH /qr/{id}/settings` → 403 |

## Document Vault

The checklist asks for "signed, expiring links, no public S3 URLs". **The vault hands out no
S3 link at all**, which is stronger: the download link points back at the API, which checks
the session and the circle membership on every request and streams the bytes itself. There
is no URL that works outside the app, so there is nothing to forward, leak or expire late.

| # | Check | Result | Evidence |
|---|---|---|---|
| 13 | The download link is an API route, not an object URL | **Pass** | `/api/v1/documents/{id}/download` |
| 14 | No S3 host appears in it | **Pass** | no `amazonaws`, no bucket host |
| 15 | It carries an expiry | **Pass** | `expiresAt`, five minutes out |
| 16 | The owner can download through it | **Pass** | → 200 |
| 17 | Without a session it gives nothing | **Pass** | → 401 |
| 18 | Somebody outside the circle cannot download it | **Pass** | → 404 |
| 19 | …nor even obtain the link | **Pass** | → 404 |
| 20 | No session gets no link | **Pass** | → 401 |

**Still to confirm on AWS:** that Block Public Access is on for the production bucket and
that no object carries a public ACL. A local store answers whatever it is asked, so this one
cannot be settled anywhere but the live account. See `docs/backups.md` for the bucket names
and the inverted naming.

## Session cookies, and sessions ending

| # | Check | Result | Evidence |
|---|---|---|---|
| 21 | Auth cookies are `HttpOnly` | **Pass** | every `kc_*` cookie |
| 22 | Auth cookies carry `SameSite` | **Pass** | `SameSite=Lax` locally, `Strict` in deployed config |
| 23 | `Secure` is set wherever the deployment is https | **Fail in production** | `COOKIE_SECURE=false` on both deployed task definitions — see below |
| 24 | A live session can refresh | **Pass** | → 201 |
| 25 | Signing out kills the refresh token | **Pass** | → 401 |
| 26 | **Changing the password ends every other session** | **Pass** *(was a fail; fixed — see below)* | → 401 on a session issued before the change |

## Rate limits

| # | Check | Result | Evidence |
|---|---|---|---|
| 27 | Sign-in | **Pass** | 30 of 40 attempts refused with 429 |
| 28 | Verification codes | **Pass** | 40 of 40 refused with 429 |
| 29 | Password reset | **Pass** | 40 of 40 refused with 429 |
| 30 | The public contact form | **Pass** | 40 of 40 refused with 429 |

These are the local limits. Production traffic is heavier than one machine hammering an
endpoint, so the thresholds are worth a look before launch rather than being assumed right.

## Security headers

| # | Check | Result | Evidence |
|---|---|---|---|
| 31 | `X-Content-Type-Options` | **Pass** | `nosniff` |
| 32 | `X-Frame-Options` | **Pass** | `SAMEORIGIN`, on the API and the web app |
| 33 | CSP with `frame-ancestors` | **Pass** | `default-src 'self'; …` |
| 34 | HSTS | **Pass** | `max-age=31536000; includeSubDomains` |
| 35 | No framework banner | **Pass** | no `X-Powered-By` |

## Dependency vulnerability scan

`npm audit --omit=dev`, 11 November 2026.

**Before:** backend 14 (1 critical, 9 high, 4 moderate); frontend 3 (1 critical, 2 high).

**After: 0 and 0.**

What that took, and what each one was:

| Package | Severity | What it was | What was done |
|---|---|---|---|
| `next` 16.0.0–16.4.0 | **Critical** | Unauthenticated remote code execution in the Image Optimization API with SVG files, plus a DoS in Server Actions and a second RCE in `use cache` | Upgraded to 16.4.6 |
| `proxy-addr` | **Critical** | IP spoofing through an IPv4-mapped IPv6 trusted subnet — it decides which IP the rate limiter counts | Upgraded in place |
| `zod` <4.6.6 | High | Memory exhaustion validating oversized collections | Upgraded to 4.6.7 |
| `nodemailer` ≤10.1.3 | High | CRLF injection in `List-*` header comments | **Removed.** It was declared and never imported; mail goes through SendGrid |
| `multer` | High | DoS through deeply nested field names and aborted uploads — the document upload path | Upgraded in place |
| `ws`, `socket.io-parser`, `engine.io`, `socket.io-adapter` | High | Memory disclosure and exhaustion | Upgraded in place |
| `body-parser`, `compression`, `js-yaml`, `qs`, `@nestjs/platform-express`, `@nestjs/swagger`, `typeorm`, `follow-redirects` | High / moderate | Assorted DoS and injection | Upgraded in place |

Afterwards: backend builds clean, **556 backend tests pass**, the frontend builds clean,
the six end-to-end tests pass, and the LunaTag, reset-password and invitation flows were
re-driven in a browser on the upgraded stack.

**One thing to decide:** `next`, `react` and `zod` are pinned to `"latest"` in the
frontend's `package.json`. That is why a critical advisory could sit in an installed
version while the manifest looked current, and it means two installs a week apart can
produce different software with no change in the repository. Pinning them to the versions
in the lockfile would make builds reproducible and upgrades deliberate.

## Found and fixed during this review

**Changing the password did not end other sessions.** `resetPassword` — the forgot-password
path — has always revoked every session and moved the credentials timestamp.
`changePassword`, the one in settings, updated the hash, sent an email, and left every other
session alive. So somebody who changed their password *because* they thought another person
was in their account left that person signed in. Both paths now end the same way, and the
browser that made the change is handed a fresh session so it is not signed out for its
trouble. Covered by `password-change-ends-sessions.spec.ts`; proven against the running
stack, where a session minted before the change now fails to refresh with 401.

**A forwarded invitation could open an account.** Registration did not apply the invited-email
lock that acceptance did, so anybody holding a forwarded link could create an account with
their own address, verify it, and only be refused at the last step. Covered by
`invite-locked-registration.spec.ts` and described in item 5 of the fix list.

## What the AWS account says

Read on 11 November 2026 from account `741452525162`, `us-east-1`. Remember that the names
are inverted: `wellunacare-staging-*` is **production**, `wellunacare-dev-*` is staging.
`docs/backups.md` has the full picture; these are the security-relevant parts.

**Good news first.** Both document buckets have all four Block Public Access settings on, so
no object or policy can make a document public — the check this review had open now passes.
Everything is encrypted at rest (RDS with a customer-managed KMS key, S3 with AES256).
Neither database is publicly accessible. `AUTH_DEBUG_TOKENS` and
`AUTH_RETURN_TOKENS_IN_RESPONSE` are `false` in both environments, which is what they must
be: with either on, a password reset returns its own token in the response body.

**Three things to fix, none of which can be fixed from the repository:**

1. **`COOKIE_SECURE=false` in production.** The site is served over HTTPS, and the session
   cookie is issued without the `Secure` flag, so a browser will send it over plain HTTP to
   the same host. HSTS (`max-age=31536000; includeSubDomains`) covers a browser that has
   already seen the site, which is most of the risk, but not the first request, and not a
   browser that has had its HSTS state cleared. `HttpOnly` and `SameSite=strict` are both
   set, so this is a hardening gap rather than an open door — but it is a one-word change on
   the GitHub Environment variable and there is no reason to carry it.

2. **Every secret is a plaintext environment variable in the ECS task definition**, rather
   than an ECS `secrets` reference to Secrets Manager or SSM Parameter Store. That includes
   `JWT_PRIVATE_KEY` (which signs every session token), `APP_ENCRYPTION_KEY`,
   `DATABASE_PASSWORD`, `STRIPE_SECRET_KEY`, `SENDGRID_API_KEY`, `S3_SECRET_ACCESS_KEY`,
   `CLOUDINARY_API_SECRET`, `TURNSTILE_SECRET_KEY` and `BOOTSTRAP_ADMIN_PASSWORD`. Anybody
   with `ecs:DescribeTaskDefinition` — a read-only permission usually handed out freely —
   can read all of them, in the current revision and in every historical revision (the
   production task is on revision 40, staging on 47). Moving them to Secrets Manager is the
   fix; rotating them afterwards is the other half, because they have been readable this way
   for as long as they have existed.

3. **Three people hold credentials that can read every family's health data.**
   `DavidRGayman` has `AdministratorAccess` with two active access keys; `Dev-1` and
   `GordonDev` have `PowerUserAccess` through the `Developers` group, which includes full
   RDS and S3. `JamDEV2080` has an active access key since June and no policies at all —
   harmless today, and an account nobody is watching. For a HIPAA-adjacent product this list
   should be short, deliberate, and reviewed when anybody leaves.

## Still to do

- **Fix the three items above.** They need AWS console or GitHub Environment access.
- **Production rate limits** reviewed against expected traffic rather than left at defaults.
- **A penetration test**, if the client wants one before launch.
