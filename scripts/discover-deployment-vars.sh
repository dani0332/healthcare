#!/usr/bin/env bash
#
# Prints the GitHub Environment variables for one deployment environment, read from the
# live AWS resources rather than guessed.
#
#   ./scripts/discover-deployment-vars.sh                                    # list what exists
#   ./scripts/discover-deployment-vars.sh staging <cluster> <be-svc> <fe-svc>  # dry run
#   ./scripts/discover-deployment-vars.sh staging <cluster> <be-svc> <fe-svc> --apply
#
# Without --apply it only prints the `gh variable set` commands it would run; nothing is
# written anywhere. With --apply it creates the GitHub Environment if missing and sets the
# variables, using whatever account `gh auth login` has. It never writes to AWS.
#
# Frontend values are not discoverable, so pass them in:
#   APP_URL=https://staging.getwelluna.com TURNSTILE_SITE_KEY=0x... #     ./scripts/discover-deployment-vars.sh staging <cluster> <be-svc> <fe-svc> --apply

set -euo pipefail

REGION="${AWS_REGION:-us-east-1}"
REPO="${GITHUB_REPO:-Welluna-Org/Welluna}"

aws_q() { aws --region "$REGION" "$@"; }

if [ $# -lt 4 ]; then
  echo "Discovering what is available in ${REGION}..." >&2
  echo >&2
  echo "Clusters:" >&2
  aws_q ecs list-clusters --query 'clusterArns[]' --output text | tr '\t' '\n' | sed 's|.*/|  |' >&2
  echo >&2
  for arn in $(aws_q ecs list-clusters --query 'clusterArns[]' --output text); do
    name="${arn##*/}"
    echo "Services in ${name}:" >&2
    aws_q ecs list-services --cluster "$name" --query 'serviceArns[]' --output text \
      | tr '\t' '\n' | sed 's|.*/|  |' >&2
    echo >&2
  done
  echo "ECR repositories:" >&2
  aws_q ecr describe-repositories --query 'repositories[].repositoryName' --output text \
    | tr '\t' '\n' | sed 's|^|  |' >&2
  echo >&2
  echo "Then re-run:" >&2
  echo "  $0 <staging|production> <cluster> <backend-service> <frontend-service>" >&2
  exit 0
fi

ENVIRONMENT="$1"
CLUSTER="$2"
BACKEND_SERVICE="$3"
FRONTEND_SERVICE="$4"
APPLY="${5:-}"

case "$ENVIRONMENT" in
  staging|production) ;;
  *) echo "Environment must be 'staging' or 'production', got '$ENVIRONMENT'." >&2; exit 1 ;;
esac

if [ "$APPLY" = "--apply" ]; then
  command -v gh >/dev/null || { echo "--apply needs the GitHub CLI. See cli.github.com, then 'gh auth login'." >&2; exit 1; }
  gh auth status >/dev/null 2>&1 || { echo "Not signed in. Run 'gh auth login' first." >&2; exit 1; }
fi

# Production values come from the project guide; staging has no known domain yet.
if [ "$ENVIRONMENT" = "production" ]; then
  APP_URL="${APP_URL:-https://www.getwelluna.com}"
  TURNSTILE_SITE_KEY="${TURNSTILE_SITE_KEY:-0x4AAAAAAEsD86tccj8A_l6s}"
else
  APP_URL="${APP_URL:-https://REPLACE_ME}"
  TURNSTILE_SITE_KEY="${TURNSTILE_SITE_KEY:-REPLACE_ME}"
fi
API_URL="${API_URL:-${APP_URL}/api/v1}"
IDLE_TIMEOUT_MS="${IDLE_TIMEOUT_MS:-3600000}"
IDLE_WARNING_MS="${IDLE_WARNING_MS:-180000}"

ACCOUNT_ID=$(aws_q sts get-caller-identity --query Account --output text)

# --- read both services -------------------------------------------------------
describe_service() {
  aws_q ecs describe-services --cluster "$CLUSTER" --services "$1" --query 'services[0]'
}

backend_json=$(describe_service "$BACKEND_SERVICE")
frontend_json=$(describe_service "$FRONTEND_SERVICE")

backend_taskdef=$(echo "$backend_json" | jq -r '.taskDefinition')
frontend_taskdef=$(echo "$frontend_json" | jq -r '.taskDefinition')

# Family without the :revision suffix -- the workflow always resolves the newest revision.
backend_family=$(echo "$backend_taskdef" | sed 's|.*/||; s|:[0-9]*$||')
frontend_family=$(echo "$frontend_taskdef" | sed 's|.*/||; s|:[0-9]*$||')

describe_taskdef() {
  aws_q ecs describe-task-definition --task-definition "$1" --query 'taskDefinition'
}

backend_td=$(describe_taskdef "$backend_taskdef")
frontend_td=$(describe_taskdef "$frontend_taskdef")

# The container whose image the workflow replaces. With several containers the first is a
# guess, so they are all listed in the warnings below.
backend_container=$(echo "$backend_td" | jq -r '.containerDefinitions[0].name')
frontend_container=$(echo "$frontend_td" | jq -r '.containerDefinitions[0].name')

# ECR repository from the image currently deployed.
backend_repo=$(echo "$backend_td" | jq -r '.containerDefinitions[0].image' | sed 's|.*/||; s|:.*||')
frontend_repo=$(echo "$frontend_td" | jq -r '.containerDefinitions[0].image' | sed 's|.*/||; s|:.*||')

# Migrations reuse the backend service's networking so they can reach the same database.
net=$(echo "$backend_json" | jq -r '.networkConfiguration.awsvpcConfiguration')
subnets=$(echo "$net" | jq -r '.subnets | join(",")')
security_groups=$(echo "$net" | jq -r '.securityGroups | join(",")')
assign_public_ip=$(echo "$net" | jq -r '.assignPublicIp // "DISABLED"')

# --- checks that would otherwise surface as a failed first deploy -------------
echo "# ---------------------------------------------------------------------" >&2
echo "# Checks" >&2

backend_container_count=$(echo "$backend_td" | jq '.containerDefinitions | length')
if [ "$backend_container_count" -gt 1 ]; then
  echo "# WARNING: backend task has ${backend_container_count} containers. Confirm BACKEND_CONTAINER_NAME:" >&2
  echo "$backend_td" | jq -r '.containerDefinitions[].name' | sed 's|^|#   - |' >&2
fi

if ! echo "$backend_td" | jq -e '.containerDefinitions[0].environment[]? | select(.name == "DATABASE_HOST")' >/dev/null; then
  echo "# WARNING: backend task has no DATABASE_HOST. The migration script reads the discrete" >&2
  echo "#          DATABASE_HOST/PORT/USERNAME/PASSWORD/NAME vars and never DATABASE_URL," >&2
  echo "#          so migrations will fail even though the app starts fine." >&2
fi

if ! echo "$backend_td" | jq -e '.containerDefinitions[0].environment[]? | select(.name == "DATABASE_RUN_MIGRATIONS" and .value == "false")' >/dev/null; then
  echo "# WARNING: set DATABASE_RUN_MIGRATIONS=false on the backend task definition, or every" >&2
  echo "#          starting task will race the pipeline's migration step." >&2
fi

backend_port=$(echo "$backend_td" | jq -r '.containerDefinitions[0].portMappings[0].containerPort // "unset"')
backend_port_env=$(echo "$backend_td" | jq -r '.containerDefinitions[0].environment[]? | select(.name == "PORT") | .value')
echo "# Backend containerPort=${backend_port}, PORT env=${backend_port_env:-unset}. These must agree" >&2
echo "#   with each other and with the target group health check." >&2

cpu_arch=$(echo "$backend_td" | jq -r '.runtimePlatform.cpuArchitecture // "X86_64 (default)"')
echo "# Backend CPU architecture: ${cpu_arch} -- the pipeline builds ARM64." >&2
echo "# ---------------------------------------------------------------------" >&2
echo >&2

# --- emit or apply ------------------------------------------------------------
if [ "$APPLY" = "--apply" ]; then
  # Idempotent: PUT on an existing environment is a no-op.
  echo "Creating environment '${ENVIRONMENT}' on ${REPO} (if absent)..." >&2
  gh api -X PUT "repos/${REPO}/environments/${ENVIRONMENT}" --silent
fi

set_var() {
  if [ "$APPLY" = "--apply" ]; then
    if [ -z "$2" ] || [ "$2" = "REPLACE_ME" ] || [[ "$2" == *REPLACE_ME* ]]; then
      echo "  skipped $1 (no value supplied)" >&2
      return
    fi
    gh variable set "$1" --env "$ENVIRONMENT" --repo "$REPO" --body "$2" >/dev/null
    echo "  set $1" >&2
  else
    echo "gh variable set $1 --env ${ENVIRONMENT} --repo ${REPO} --body '$2'"
  fi
}

[ "$APPLY" = "--apply" ]   && echo "Setting variables..." >&2   || echo "# Dry run for '${ENVIRONMENT}'. Add --apply to execute, or paste these values by hand."
echo
set_var AWS_REGION "$REGION"
set_var AWS_ACCOUNT_ID "$ACCOUNT_ID"
echo "# Create this role first -- see docs/deployment.md"
set_var AWS_ROLE_ARN "arn:aws:iam::${ACCOUNT_ID}:role/welluna-gha-${ENVIRONMENT}"
echo
set_var ECS_CLUSTER "$CLUSTER"
set_var ECS_BACKEND_SERVICE "$BACKEND_SERVICE"
set_var ECS_FRONTEND_SERVICE "$FRONTEND_SERVICE"
set_var ECS_BACKEND_TASK_FAMILY "$backend_family"
set_var ECS_FRONTEND_TASK_FAMILY "$frontend_family"
set_var BACKEND_CONTAINER_NAME "$backend_container"
set_var FRONTEND_CONTAINER_NAME "$frontend_container"
set_var ECR_BACKEND_REPOSITORY "$backend_repo"
set_var ECR_FRONTEND_REPOSITORY "$frontend_repo"
echo
set_var MIGRATION_SUBNETS "$subnets"
set_var MIGRATION_SECURITY_GROUPS "$security_groups"
set_var MIGRATION_ASSIGN_PUBLIC_IP "$assign_public_ip"
echo
[ "$APPLY" = "--apply" ] || echo "# Frontend build-time values -- inlined into the public JS bundle, so not secrets."
set_var NEXT_PUBLIC_API_URL "$API_URL"
set_var NEXT_PUBLIC_APP_URL "$APP_URL"
set_var NEXT_PUBLIC_TURNSTILE_SITE_KEY "$TURNSTILE_SITE_KEY"
set_var NEXT_PUBLIC_IDLE_TIMEOUT_MS "$IDLE_TIMEOUT_MS"
set_var NEXT_PUBLIC_IDLE_WARNING_MS "$IDLE_WARNING_MS"

if [ "$APPLY" = "--apply" ]; then
  echo >&2
  echo "Done. Remaining manual steps:" >&2
  echo "  1. Create the IAM role ${ENVIRONMENT} points at (docs/deployment.md)" >&2
  [ "$ENVIRONMENT" = "production" ] &&     echo "  2. Add required reviewers: Settings -> Environments -> production" >&2
  echo >&2
  echo "Current values:" >&2
  gh variable list --env "$ENVIRONMENT" --repo "$REPO" >&2
fi
