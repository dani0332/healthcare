# Security review — 10 November 2026

Written for: the Welluna team and the client reviewing the pre-release checklist.

Every check below was run against a full local stack — Postgres, the NestJS API and the
Next.js app — with two real accounts: an account holder and a caregiver invited into their
care circle. "Pass" means the behaviour was observed, not that the code looked right.

The script is `t18-security.mjs`; it can be re-run against any environment by pointing `API`
at it.

## Results

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | A signed-in stranger cannot read another family's care profile by changing the id | **Pass** | `GET /profiles/{other}` → 404 |
| 2 | …nor edit it | **Pass** | `PATCH /profiles/{other}` → 404 |
| 3 | …nor read its vitals | **Pass** | `GET /vitals?profileId={other}` → 404 |
| 4 | …nor list its documents | **Pass** | `GET /documents?profileId={other}` → 404 |
| 5 | No session gets nothing | **Pass** | → 401 |
| 6 | A Viewer can read the profile they were invited to | **Pass** | → 200 |
| 7 | A Viewer cannot edit | **Pass** | `PATCH /profiles/{id}` → 403 |
| 8 | A Viewer cannot invite others | **Pass** | `POST /circle/invite` → 403 |
| 9 | A Viewer cannot delete the profile | **Pass** | `DELETE /profiles/{id}` → refused |
| 10 | Auth cookies are `HttpOnly` | **Pass** | `kc_access`, `kc_refresh` |
| 11 | Auth cookies carry `SameSite` | **Pass** | `SameSite=Strict` |
| 12 | No session token is readable by page scripts | **Pass** | no non-`HttpOnly` `kc_*` cookie |
| 13 | Sign-in is rate limited | **Pass** | 17 of 40 attempts refused with 429 |
| 14 | `X-Content-Type-Options` | **Pass** | `nosniff` |
| 15 | Clickjacking protection | **Pass** | `X-Frame-Options: SAMEORIGIN` + CSP `frame-ancestors` |
| 16 | HSTS | **Pass** | `max-age=31536000; includeSubDomains` |
| 17 | No framework banner | **Pass** | no `X-Powered-By` |

404 rather than 403 on checks 1–4 is deliberate: a 403 would confirm that the id exists.

## Found and fixed during this review

**A paid plan could be granted from the browser.** `PATCH /subscriptions/me` with
`{"plan":"family"}` returned 200 and moved the account onto Family with a fresh fourteen-day
trial, repeatable indefinitely. The guard required three conditions at once — not the free
plan, *and* Stripe configured, *and* an existing Stripe subscription — so any account that
had never paid satisfied none of the third and passed straight through. Paid plans are now
granted only by a signature-verified Stripe webhook. Covered by
`paid-plan-requires-payment.spec.ts`.

**The public contact form had no bot challenge.** It handed off to `mailto:` rather than
submitting, so there was nothing to protect; now that it posts, it is behind Turnstile
verified server-side, and `/support` is in the sensitive rate-limit bucket.

## Still to do — needs access this review did not have

These are on the Security tab and cannot be answered from the code alone.

- **Document Vault links.** The code builds signed, expiring S3 URLs and the bucket policy in
  `docs/s3-storage-policy.json` denies public reads. Confirm on the live bucket that Block
  Public Access is on and that no object has a public ACL.
- **Dependency vulnerability scan.** Run `npm audit --omit=dev` in `backend/` and `frontend/`
  and record what is outstanding.
- **Password reset and verification-code rate limits** were checked for sign-in only. The
  same bucket covers `/auth`, `/verify` and `/password` paths, but confirm the limits are
  right for production traffic rather than the defaults.
- **Sessions end on password change.** The refresh token carries `credentialsUpdatedAt` and
  is re-checked on every refresh, so this should hold; it was not exercised here.
- **Penetration test**, if the client wants one before launch.
