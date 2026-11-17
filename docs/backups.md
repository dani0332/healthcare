# Backups and restore

Written for: whoever holds the AWS account for Welluna, and whoever has to restore it.

This answers the five questions the pre-release checklist asks. Every figure below was read
from the live AWS account on **11 November 2026** (`us-east-1`, account `741452525162`), not
assumed. Where something is not set up, it says so.

## The naming, before anything else

The resource names do not mean what they say, and getting this wrong is how somebody
restores the wrong database:

| Resource | What it actually is |
|---|---|
| `wellunacare-staging-cluster`, `wellunacare-staging-storage` | **Production** — serves `www.getwelluna.com` |
| `wellunacare-dev-cluster`, `wellunacare-dev-storage` | **Staging** — serves `staging.getwelluna.com` |
| `wellunacare-staging-db`, database `postgres` | **Production data** |
| `wellunacare-staging-db`, database `wellunacaredev` | **Staging data** |
| `wellunacare-prod-db` | **Nothing.** Running, available, and not referenced by any task definition |

Yes: production and staging are two databases **inside one RDS instance**, and the instance
with `prod` in its name is the unused one. See "Before launch" for what to do about both.

## 1. What is backed up

Three things hold state. Everything else is rebuilt from the repository on each deploy.

| What | Where it lives | Why it matters |
|---|---|---|
| **The database** | RDS PostgreSQL 18.3, `wellunacare-staging-db`, `db.t3.micro` | Every care profile, medication, appointment, vital, document record, care circle membership, audit log — for production *and* staging |
| **Uploaded files** | S3 `wellunacare-staging-storage` (production), `wellunacare-dev-storage` (staging) | The Document Vault: directives, insurance cards, prescriptions. The database stores the key; the file is only here |
| **Configuration** | ECS task definitions and GitHub Environment variables | Secrets and settings. Not in the repository, and not reconstructible from it |

Losing the database alone loses everything. Losing the bucket alone leaves rows pointing at
files that no longer exist — the app renders the record and fails on download.

## 2. How often, and how long they are kept

- **RDS automated backups — 7 days.** Daily, in a window of 04:35–05:05 UTC. This is the AWS
  default and it has not been changed. Seven days means a problem noticed on the eighth day
  cannot be undone.
- **Point-in-time recovery — on.** `LatestRestorableTime` tracks within about a minute of
  now, so a restore can be aimed at a moment, not just at last night's backup. This is what
  turns "we restore last night" into "we restore to 14:32".
- **Manual snapshots — three, none of them recent, none of the production database alone.**
  `wellunacare-staging-db-snapshot` (10 June 2026),
  `wellunacare-manual-preprod-2026-08-13` (13 August),
  `wellunacare-preprod-restore-2026-08-14` (13 August). All are of the shared instance.
  Nothing has been snapshotted since August, and ten-plus migrations are waiting to run
  against production.
- **S3 versioning — on for production** (`wellunacare-staging-storage`),
  **off for staging** (`wellunacare-dev-storage`). So a document deleted or overwritten in
  production can be recovered; one in staging cannot.

## 3. Where they are stored, and whether they are encrypted

- **Encryption at rest: on, everywhere.** RDS is encrypted with the customer-managed KMS key
  `83340bfb-3fa8-48fb-b860-85209ec43828`; both S3 buckets have default encryption with
  AES256 and bucket keys enabled. Automated backups and snapshots inherit the RDS key.
- **Region:** everything is in `us-east-1`. **No cross-region copy is configured**, so a
  region-level failure takes the backups with the thing they back up.
- **Nothing is off-site from AWS.** If that matters to the client it is a decision to take
  before launch, not after.
- **Public access: blocked.** Both buckets have all four Block Public Access settings on
  (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`), so
  no object or policy can make a document public. This is the check the security review had
  open; it passes.

## 4. How to restore, and when it was last tested

**Database, to a point in time**

1. RDS → `wellunacare-staging-db` → Actions → Restore to point in time. This creates a *new*
   instance; it never overwrites the running one.
2. Point the backend at it by changing `DATABASE_HOST` on the ECS task definition
   (`wellunacare-staging-backend-task` for production) and redeploying.
   `docs/deployment.md` covers task definition changes.
3. Check `/api/v1/health` reports ok, then sign in and open a care profile.

**Note what this costs you:** because production and staging share the instance, a
point-in-time restore moves *both* databases to that moment. You cannot roll production back
without rolling staging back, or the other way round.

**A deleted production document**

S3 → `wellunacare-staging-storage` → the object → Versions → delete the delete marker.
In staging there is nothing to restore, because versioning is off there.

**Last tested: no record.** There is a snapshot named
`wellunacare-preprod-restore-2026-08-14`, which suggests somebody did restore something on
14 August, but nothing records what was restored, whether the app was pointed at it, or how
long it took. A backup nobody has restored on purpose, and written down, is a belief rather
than a backup. Do one restore into a throwaway instance before launch and record the date
and the elapsed time here — the elapsed time is what tells you how long an outage lasts.

## 5. Who has access

Three people can restore the database, read every file in the Document Vault, and delete
both:

| Who | How |
|---|---|
| `DavidRGayman` | `AdministratorAccess`, with **two active access keys** (10 August and 29 September) |
| `Dev-1` | `PowerUserAccess`, through the `Developers` group — full RDS and S3, everything except IAM |
| `GordonDev` | `PowerUserAccess`, through the `Developers` group; one active access key since 12 August |

Also present: `JamDEV2080`, with **an active access key since June and no policies at all**,
and the two service accounts `wellunacare-github-actions-runner` (CI/CD) and
`wellunacare-staging-s3-user` (bucket access).

The application's own role is `wellunacare-ecs-task-role`, scoped by
`docs/s3-storage-policy.json` to its bucket. It can read and write documents; it cannot
restore anything, which is correct.

**Backups contain health records in clear form once restored.** Whoever can restore one can
read every family's data, so this list should be as short as the list of people who can read
production, and it should be reviewed when anybody leaves.

## Before launch

- [ ] **Separate production from staging.** They share one `db.t3.micro` with no Multi-AZ, so
      a staging migration or a staging load spike is a production incident, and neither can
      be restored without the other.
- [ ] **Decide what `wellunacare-prod-db` is for.** It is running, costing money, holding no
      traffic, and its name invites somebody to point production at it by mistake.
- [ ] **Turn on deletion protection** for the database. It is off, so one
      `delete-db-instance` ends the company.
- [ ] **Raise the backup retention** above the 7-day default, and decide whether a
      cross-region snapshot copy is wanted.
- [ ] **Turn on S3 versioning for `wellunacare-dev-storage`** if staging documents matter.
- [ ] **Take a manual snapshot immediately before the production migration run.**
- [ ] **Do one restore, end to end, and record the date and how long it took here.**
- [ ] **Remove the orphaned access key on `JamDEV2080`**, and review whether two admin keys
      are both needed.
