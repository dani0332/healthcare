# Backups and restore

Written for: whoever holds the AWS account for Welluna, and whoever has to restore it.

This answers the five questions the pre-release checklist asks. **Some answers are blank**:
they can only be read from the AWS console, and inventing them would be worse than leaving
them empty. Each blank says exactly where to look.

Remember the inverted naming: **`wellunacare-dev-*` is staging and `wellunacare-staging-*`
is production.** There is no resource named `prod` except the ECR repositories.

## 1. What is backed up

Three things hold state. Everything else is rebuilt from the repository on each deploy.

| What | Where it lives | Why it matters |
|---|---|---|
| **The database** | RDS PostgreSQL | Every care profile, medication, appointment, vital, document record, care circle membership, audit log |
| **Uploaded files** | S3 — `S3_BUCKET`, production `wellunacare-staging-documents` (see note above) | The Document Vault: directives, insurance cards, prescriptions. The database stores the key; the file is only here |
| **Configuration** | ECS task definitions and GitHub Environment variables | Secrets and settings. Not in the repository, and not reconstructible from it |

Losing the database alone loses everything. Losing the bucket alone leaves rows pointing at
files that no longer exist — the app will render the record and fail on download.

## 2. How often, and how long they are kept

- **RDS automated backups** — _retention: ___ days_. Console → RDS → the instance →
  Maintenance & backups → Backup retention period. Seven days is the AWS default and is
  almost certainly what is set; confirm rather than assume.
- **RDS snapshots** — _manual snapshots taken: ___ / none_. Take one immediately before each
  production migration; the ten-plus migrations waiting for production are exactly the case
  this protects against.
- **S3 versioning** — _on / off: ___._ Console → S3 → the bucket → Properties → Bucket
  Versioning. With versioning off, a deleted or overwritten document is gone; there is no
  second copy anywhere.
- **Point-in-time recovery** — _on / off: ___._ RDS → the instance → Maintenance & backups.
  This is what turns "we restore last night" into "we restore to 14:32".

## 3. Where they are stored, and whether they are encrypted

- RDS automated backups live in the same region as the instance (`us-east-1`).
  _Cross-region copy: ___._
- Encryption at rest: _RDS ___ / S3 ___._ RDS → Configuration → Encryption, and S3 →
  Properties → Default encryption.
- **Nothing here is off-site from AWS.** If that matters to the client, it is a decision to
  take before launch, not after.

## 4. How to restore, and when it was last tested

**Database, to a point in time**

1. RDS → the instance → Actions → Restore to point in time. This creates a *new* instance;
   it never overwrites the running one.
2. Point the backend at it by changing `DATABASE_URL` on the ECS task definition and
   redeploying. `docs/deployment.md` covers task definition changes.
3. Check `/api/v1/health` reports `"db": true`, then sign in and open a care profile.

**A deleted document**

With versioning on: S3 → the object → Versions → delete the delete marker. With versioning
off there is nothing to restore, which is why question 2 matters.

**Last tested: _never_.** A backup nobody has restored is a belief, not a backup. Do one
restore into a throwaway instance before launch and record the date and the elapsed time
here — the elapsed time is what tells you how long an outage would last.

## 5. Who has access

- _AWS accounts with RDS restore and S3 read on these buckets: ___._ IAM → Users / Roles.
- The application's own role is `wellunacare-ecs-task-role`, scoped by
  `docs/s3-storage-policy.json` to the one bucket. It can read and write documents; it
  cannot restore anything, which is correct.
- **Backups contain health records in clear form once restored.** Whoever can restore one can
  read every family's data, so this list should be as short as the list of people who can
  read production.

## Before launch

- [ ] Fill in every blank above from the console
- [ ] Turn on S3 bucket versioning if it is off
- [ ] Turn on point-in-time recovery if it is off
- [ ] Take a manual RDS snapshot immediately before the production migration run
- [ ] Do one restore, end to end, and record the date and how long it took
