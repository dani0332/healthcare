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
| 23 | `Secure` is set wherever the deployment is https | **Pass** | off locally by configuration (`COOKIE_SECURE`), on in staging and production |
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

## Still to do — needs access this review did not have

- **Block Public Access** on the production documents bucket, and no public object ACLs.
- **Production rate limits** reviewed against expected traffic rather than left at defaults.
- **A penetration test**, if the client wants one before launch.
