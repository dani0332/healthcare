# Deployment

Two environments, driven by branch:

| Branch | Environment | Gate |
|---|---|---|
| `develop` | staging | none — deploys on merge |
| `main` | production | required reviewers on the GitHub Environment |

Both run the same pipeline ([`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)):

```
verify ──┐
         ├─→ build backend + frontend (arm64) ─→ migrate ─→ deploy backend ─→ deploy frontend
preflight┘
```

Migrations run as a **one-off ECS task against the newly registered task definition
revision**, and must exit 0 before any service is updated. A failed migration stops the
deploy with the current version still serving.

---

## 1. AWS: create the OIDC provider (once per account)

Only needed if GitHub is not already a federated provider in account `741452525162`:

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com
```

## 2. AWS: create one role per environment

Two roles, so a staging deploy can never touch production.

**Trust policy** — note `ref:refs/heads/develop` for staging, `main` for production. This is
what stops a pull request from assuming the role. The repository is `Welluna-Org/Welluna`;
the old `chip2333/Welluna` path is only a redirect and will not match the OIDC subject.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::741452525162:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
      },
      "StringLike": {
        "token.actions.githubusercontent.com:sub": "repo:Welluna-Org/Welluna:ref:refs/heads/develop"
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
