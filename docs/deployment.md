# Deployment

Two environments, driven by branch:

| Branch | GitHub Environment | ECS cluster | ECR repositories | Gate |
|---|---|---|---|---|
| `develop` | staging | `wellunacare-dev-cluster` | `wellunacare-dev-*` | none |
| `main` | production | `wellunacare-staging-cluster` | `wellunacare-prod-*` | required reviewers |

> **The AWS names are misleading and do not match what they run.** The cluster called
> *staging* is production — its services pull `wellunacare-prod-backend` and
> `wellunacare-prod-frontend` — and the cluster called *dev* is staging. There is no
> cluster named `prod`. Nothing here can be renamed in place (see Renaming below), so the
> GitHub Environment variables carry the correct mapping and this table is the reference.

> **Architecture is not uniform.** Every task is ARM64 except the staging backend
> (`wellunacare-dev-backend-task`), which is X86_64. `BACKEND_PLATFORM` and
> `FRONTEND_PLATFORM` per environment select both the build platform and the runner, and the
> build fails if the pushed image does not match.

Both run the same pipeline ([`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)):

```
verify ──┐
         ├─→ build backend + frontend (arm64) ─→ migrate ─→ deploy backend ─→ deploy frontend
preflight┘
```

Migrations are fully automatic in both environments — nobody logs into a database.

```
Check for pending  →  Apply  →  Verify schema  →  deploy backend  →  deploy frontend
```

All three migration steps run **inside the image about to be deployed**, against the task
definition revision that will serve traffic, so what they report is exactly what the new code
expects.

| Step | What it does | On failure |
|---|---|---|
| Check for pending | Lists pending migrations by name, in apply order | Blocks. Exit 2 means the database is *ahead* of this build |
| Apply | `runMigrations({ transaction: 'all' })` — one transaction | Whole batch rolls back; nothing deployed |
| Verify schema | Re-checks that 0 remain pending | Blocks before any traffic |

Nothing is deployed until all three pass, so a failed migration leaves the current version
serving an unchanged schema.

**Ordering** is by the timestamp suffix on each migration class, which is TypeORM's own rule.
**The database-ahead check** catches the case nothing else does: a newer release migrated and
was then rolled back, so the schema has moved on while the code being deployed has not.
Deploying into that gives you entities that no longer match the tables.

Set `DATABASE_RUN_MIGRATIONS=false` on the app task definitions (already done on both) so
starting tasks do not race the pipeline's migration step.

---

## 1. AWS: create the OIDC provider (once per account) — DONE

Only needed if GitHub is not already a federated provider in account `741452525162`:

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com
```

## 2. AWS: create one role per environment — DONE

> Both roles exist: `welluna-gha-staging` and `welluna-gha-production`, each trusting only
> its own GitHub Environment, with ECR push, ECS deploy, CloudWatch log read, and `PassRole`
> limited to `wellunacare-ecs-execution-role` and `wellunacare-ecs-task-role`.

Two roles, so a staging deploy can never touch production.

**Trust policy.** Every job that touches AWS declares `environment:`, so GitHub issues the
token with subject `repo:ORG/REPO:environment:<name>` — **not** `ref:refs/heads/<branch>`.
Pinning the branch form instead is the mistake that produces:

```
Could not assume role with OIDC: The web identity token provided could not be validated.
```

Scoping to the environment is also tighter: combined with each environment's deployment
branch policy (staging → `develop`, production → `main`), the branch is enforced by GitHub
before the token is ever issued. The repository is `Welluna-Org/Welluna`; the old
`chip2333/Welluna` path is only a redirect and will not match.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::741452525162:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:Welluna-Org/Welluna:environment:staging"
      }
    }
  }]
}
```

**Permission policy** — scope the resources to that environment's cluster and repositories.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EcrPush",
      "Effect": "Allow",
      "Action": [
        "ecr:GetAuthorizationToken",
        "ecr:BatchCheckLayerAvailability",
        "ecr:InitiateLayerUpload",
        "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload",
        "ecr:PutImage",
        "ecr:BatchGetImage",
        "ecr:GetDownloadUrlForLayer"
      ],
      "Resource": "*"
    },
    {
      "Sid": "EcsDeploy",
      "Effect": "Allow",
      "Action": [
        "ecs:DescribeTaskDefinition",
        "ecs:RegisterTaskDefinition",
        "ecs:DescribeServices",
        "ecs:UpdateService",
        "ecs:RunTask",
        "ecs:DescribeTasks"
      ],
      "Resource": "*"
    },
    {
      "Sid": "PassTaskRoles",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": [
        "arn:aws:iam::741452525162:role/ecsTaskExecutionRole",
        "arn:aws:iam::741452525162:role/<your-task-role>"
      ]
    }
  ]
}
```

`iam:PassRole` is the one people miss — `RegisterTaskDefinition` and `RunTask` both need to
pass the execution and task roles named in the task definition.

## 3. GitHub: create the two Environments

**Settings → Environments** → `staging` and `production`.

On **production** only, add **Required reviewers**. That is the entire approval gate; the
workflow needs no change.

Optionally restrict each environment to its branch under *Deployment branches*.

## 4. GitHub: set the variables

Per environment, under **Variables** (not Secrets — none of these are sensitive; the
`NEXT_PUBLIC_*` ones are compiled into the public JS bundle by definition).

| Variable | Example |
|---|---|
| `AWS_REGION` | `us-east-1` |
| `AWS_ACCOUNT_ID` | `741452525162` |
| `AWS_ROLE_ARN` | `arn:aws:iam::741452525162:role/welluna-gha-staging` |
| `ECS_CLUSTER` | |
| `ECR_BACKEND_REPOSITORY` | `wellunacare-staging-backend` |
| `ECR_FRONTEND_REPOSITORY` | `wellunacare-staging-frontend` |
| `ECS_BACKEND_SERVICE` | |
| `ECS_FRONTEND_SERVICE` | |
| `ECS_BACKEND_TASK_FAMILY` | `staging-backend-task` |
| `ECS_FRONTEND_TASK_FAMILY` | `staging-frontend-task` |
| `BACKEND_CONTAINER_NAME` | name *inside* the task definition |
| `FRONTEND_CONTAINER_NAME` | name *inside* the task definition |
| `MIGRATION_SUBNETS` | `subnet-aaa,subnet-bbb` |
| `MIGRATION_SECURITY_GROUPS` | `sg-ccc` |
| `MIGRATION_ASSIGN_PUBLIC_IP` | `ENABLED` on a public subnet, else omit |
| `NEXT_PUBLIC_API_URL` | `https://www.getwelluna.com/api/v1` |
| `NEXT_PUBLIC_APP_URL` | `https://www.getwelluna.com` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | |
| `NEXT_PUBLIC_SOCKET_URL` | optional |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | optional |
| `NEXT_PUBLIC_IDLE_TIMEOUT_MS` | `3600000` |
| `NEXT_PUBLIC_IDLE_WARNING_MS` | `180000` |

The `preflight` job checks the required ones and fails in seconds naming anything missing,
rather than twenty minutes later with a built image pointing at nothing.

### Finding the real values

```bash
aws ecs list-clusters --region us-east-1

aws ecs list-services --cluster <CLUSTER> --region us-east-1

# task family and, importantly, the container name inside it
aws ecs describe-services --cluster <CLUSTER> --services <SERVICE> --region us-east-1 \
  --query 'services[0].taskDefinition'

aws ecs describe-task-definition --task-definition <FAMILY> --region us-east-1 \
  --query 'taskDefinition.containerDefinitions[].name'

# subnets and security groups — reuse what the service already runs in
aws ecs describe-services --cluster <CLUSTER> --services <SERVICE> --region us-east-1 \
  --query 'services[0].networkConfiguration.awsvpcConfiguration'

aws ecr describe-repositories --region us-east-1 --query 'repositories[].repositoryName'
```

---

## 5. Task definition requirements

Three things the pipeline depends on. Check them before the first run.

**a. The migration script needs the discrete database variables.** It reads
`DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_NAME`
— it never looks at `DATABASE_URL`. If your backend task definition only sets
`DATABASE_URL`, migrations will fail even though the app itself starts fine.

**b. Set `DATABASE_RUN_MIGRATIONS=false` on the backend app task definition.** The app
otherwise migrates on boot, which both duplicates the pipeline's migration step and lets
several starting tasks race each other on the same migration. The variable defaults to
`true`, so leaving it unset preserves today's behaviour.

**c. Confirm the container port.** The backend Dockerfile currently differs by branch:
`main` ships `PORT=4000`, `develop` ships `PORT=3000`. The task definition's `PORT`
environment variable overrides both, and `portMappings.containerPort` must match whatever
the app actually listens on, as must the target group's health check. Worth verifying once
per environment:

```bash
aws ecs describe-task-definition --task-definition <FAMILY> --region us-east-1 \
  --query 'taskDefinition.containerDefinitions[0].{port:portMappings,env:environment}'
```

---

## Rollback

Every deploy registers a new task definition revision, so rolling back is pointing the
service at the previous one:

```bash
aws ecs update-service --cluster <CLUSTER> --service <SERVICE> \
  --task-definition <FAMILY>:<PREVIOUS_REVISION> --region us-east-1

aws ecs wait services-stable --cluster <CLUSTER> --services <SERVICE> --region us-east-1
```

Images are tagged with the full commit SHA as well as a moving `staging` / `production` tag,
so any past build can be redeployed by SHA.

**Migrations do not roll back.** A deploy that has already migrated cannot be fully undone by
reverting the service — plan schema changes to be backward compatible with the previous
release for exactly this reason.

## Notes

- Builds run on `ubuntu-24.04-arm`, GitHub's native ARM64 runner, so no QEMU emulation.
  If your account lacks ARM runners, change `runs-on` in `deploy.yml` and add
  `docker/setup-qemu-action@v3` before the build step — correct, just slower.
- `aws ecs wait services-stable` gives up after roughly 10 minutes. A slow rollout will fail
  the job even though the deploy eventually succeeds; raise the service's deployment
  configuration or poll manually if that happens.
- Concurrency is one deploy per environment, and deliberately *not* cancel-in-progress:
  interrupting a migration or a rolling update leaves worse state than letting it finish.


---

## Environment naming

Three names are in play and only one of them is reliable.

| | Meaning | Values |
|---|---|---|
| `APP_ENVIRONMENT` | **Which deployment this is.** The canonical one. | `development` / `staging` / `production` |
| `NODE_ENV` | Node's "this is a deployed, optimised build" flag | `production` on every deployed environment |
| AWS resource names | Historical, and wrong | see the table at the top |

`GET /health` returns `APP_ENVIRONMENT`, which is the fastest way to be certain what you are
pointed at before doing anything destructive — the cluster names will not tell you.

Both deployed environments previously ran `NODE_ENV=development`; both are now `production`,
with `APP_ENVIRONMENT` carrying the distinction.

**Still inconsistent, deliberately left alone:** `JWT_ISSUER` and `JWT_AUDIENCE` are
`kincare-api` / `kincare-web` in both environments. Changing them invalidates every live
session — every signed-in user logged out — so it needs to be a scheduled change, not a
tidy-up. `S3_BUCKET` and `S3_BUCKET_NAME` are both set; only `S3_BUCKET` is read.

## Admin bootstrap

The first Super Admin is created automatically on first startup when `admin_users` is empty,
from `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` / `BOOTSTRAP_ADMIN_NAME`.

- Set on the **staging** backend task definition; deliberately **absent from production**, so
  staging credentials can never mint a production account
- The account is created with `mustChangePassword`, so the environment value buys exactly one
  sign-in — `AdminPermissionsGuard` refuses every other admin endpoint until it is replaced
- With `ADMIN_MFA_REQUIRED` at its default, TOTP is enrolled before the password change
- It never fires again once any admin exists, whatever the variables say

First sign-in at `/admin`: password → enrol 2FA → save backup codes → set your own password.

Because the password sits in the task definition, treat it as one-time. Once the real password
is set, clear `BOOTSTRAP_ADMIN_PASSWORD` from the task definition. Moving it to Secrets
Manager would be better still — the execution role needs `secretsmanager:GetSecretValue` for
that, which it does not currently have.

---

## Migration subnet preflight

The migration runs as a one-off Fargate task. A task placed in a subnet with no route to ECR
does not fail fast — it retries `GetAuthorizationToken`, times out roughly five minutes later
with `ResourceInitializationError`, and produces no container logs, because the container
never started. ECS spreads placement across the supplied subnets, so **one bad subnet among
several makes deploys fail intermittently**, which reads as flakiness rather than
misconfiguration. That is exactly how `subnet-01db7e62c845a839f` sat in production's
`MIGRATION_SUBNETS` unnoticed.

Preflight now checks each subnet in `MIGRATION_SUBNETS` before anything is built. A subnet
passes if it has an **active** default route (blackholed routes are rejected — a deleted NAT
still leaves a populated target id), or if available ECR interface endpoints with private DNS
cover it. An internet-gateway route additionally requires `MIGRATION_ASSIGN_PUBLIC_IP=ENABLED`,
since a Fargate ENI reaches an IGW only through its own public IP.

### Required IAM

The check needs three read-only actions on the deploy role, which the original policy did not
grant:

```
ec2:DescribeSubnets
ec2:DescribeRouteTables
ec2:DescribeVpcEndpoints
```

Added as a separate inline policy so the existing `welluna-deploy` policy is never rewritten:

```bash
aws iam put-role-policy   --role-name welluna-gha-production   --policy-name welluna-preflight-readonly   --policy-document file://preflight-readonly.json
# and the same for welluna-gha-staging
```

**Without these permissions the check does not block the deploy.** It warns, says which
permissions are missing, and continues. That is deliberate: this gate is a diagnostic, not a
security control, and a check that fails deploys when the check itself is broken is worse than
no check at all.

---

## Conditional deployments

A push builds and deploys only the side that changed. Backend-only, frontend-only, or both —
decided automatically from the diff, with nothing for the developer to select.

| Changed | Built | Migrations | Deployed |
|---|---|---|---|
| `backend/**` | backend | yes | backend |
| `frontend/**` | frontend | skipped | frontend |
| both | both | yes | both |
| `.github/**`, root `tsconfig*` | both | yes | both |
| nothing | nothing | skipped | nothing |

### The comparison point is what is running, not the previous commit

The `detect` job reads the image tag off each service's **running** task definition and diffs
that commit against `HEAD`. `HEAD~1` and the push's before-SHA are both wrong in the cases
that matter most:

- a deploy that failed after building leaves the older SHA serving, and the next push has to
  carry the earlier changes through as well
- several pushes can land while one deploy is in flight
- re-running an old workflow has no meaningful "previous commit"
- merge commits make `HEAD~1` ambiguous

Each side is compared separately, so a run where the backend deployed and the frontend failed
corrects itself on the next push rather than stranding the frontend.

Every failure path deploys the side in question: AWS unreachable, a tag that is not a commit
SHA, a SHA this repository no longer has, a service that cannot be read. Rebuilding something
unchanged costs a few minutes; skipping something that changed costs an outage.

### The one case it cannot see

`NEXT_PUBLIC_*` values are inlined into the frontend bundle **at build time**. Changing one in
the GitHub Environment changes no file, so nothing is detected and the running image keeps the
old value. Run the workflow manually with **force_all** after changing any of them:

```
Actions → Deploy staging → Run workflow → force_all ✓
```

Preflight warns when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` or `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
is absent, because those fail silently — the widget simply never renders — rather than
failing the build.

---

## Customer access (pre-launch mode)

Whether the public site offers **Sign in**, **Get started**, and the **waitlist** is platform
configuration, not code. Three feature flags decide, editable at
`/admin/dashboard/feature-flags` under *Customer access*:

| Flag | Code default | Production | Staging |
|---|---|---|---|
| `customer_sign_in` | on | **off** (seeded) | on |
| `customer_registration` | on | **off** (seeded) | on |
| `customer_waitlist` | on | on | on |

Each is enforced in the API as well as the UI — `CustomerAccessGuard` on `/auth/login` and
`/auth/register`, and a check in `WaitlistService.join`. Hiding the button is presentation;
the endpoint refusing is the control. The guard runs **before** `LocalAuthGuard`, so a closed
sign-in never reaches password verification.

### Why production has explicit rows and staging does not

The code defaults are *open*, which is right for development and staging and wrong for
production during pre-launch. `AddWaitlistManagementAndCustomerAccess1750730000000` therefore
seeds **closed** rows unless `APP_ENVIRONMENT` is explicitly `development` or `staging`.

Note the asymmetry: open is opt-in, not the fallback. An environment whose `APP_ENVIRONMENT`
is missing or unrecognised is seeded closed. Getting this wrong in the open direction means
the public can sign up to an unlaunched product and nothing surfaces it; getting it wrong in
the closed direction means someone flips a switch in the admin console once.

This matters on deploy: without that seeding, the migration would have quietly re-opened
public sign-in on production, because the header links it replaces were previously commented
out in the source rather than configured.

**Staging depends on `APP_ENVIRONMENT=staging` being present on its task definition** — it is
(the boot log line `Admin bootstrap skipped in staging: ...` interpolates exactly that value).
If it were ever removed, staging would come up closed and the flags would need flipping in the
console. The migration logs which branch it took, so the deploy output says what happened:

```
[migration] APP_ENVIRONMENT="staging": leaving customer sign-in and registration open.
[migration] APP_ENVIRONMENT="production": seeding customer sign-in and registration as CLOSED (pre-launch)...
```

After the first deploy the flags belong to the admin console. Flipping one takes effect
within ~30s on the marketing site (the server-side flag fetch revalidates on that interval)
and immediately on the API.

The web app reads the flags **server-side**, in the root layout, so the header renders with
the right entry points on first paint rather than flashing a Sign in link and removing it. If
the API is unreachable the frontend falls back to the code defaults (open) — the API still
refuses, so the worst case is a link that returns a clear "not open yet" message, rather than
a hidden waitlist form silently losing sign-ups.

---

## Renaming the AWS resources

Short answer: not in place. AWS does not support renaming an ECS cluster, an ECS service, a
task definition family, or an ECR repository. Each would mean creating a new one, recreating
everything inside it, repointing load balancer target groups and DNS, then deleting the old —
a migration with downtime, performed on the cluster currently serving customers.

The names cost nothing while the mapping is written down, which is what the table above and
the GitHub Environment variables now do. If the rename is worth doing later, treat it as a
planned migration in its own right:

1. Stand up `wellunacare-prod-cluster` alongside the existing one
2. Recreate both services there from the current task definitions
3. Move the target groups over and verify health
4. Repoint DNS, watch, then delete the old cluster

Leave `wellunacare-dev-cluster` until last — staging is the safe place to rehearse it.
