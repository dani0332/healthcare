#!/usr/bin/env bash
#
# Runs a one-off command in the deployed task definition and brings its output back to the
# workflow log.
#
# Sourced, not executed, so it can export results:
#   TASK_EXIT_CODE  the container's exit code
#   TASK_LOG        whatever it wrote to stdout/stderr, pulled from CloudWatch
#
# Usage:  run_one_off "<label>" <command> [args...]
#
# Expects CLUSTER, CONTAINER, TASK_DEF, SUBNETS, SECURITY_GROUPS and ASSIGN_PUBLIC_IP in the
# environment. Getting the logs matters: without them a failed migration is just "exit 1",
# and whoever is on the other end has to go digging through CloudWatch to find out why.

run_one_off() {
  local label="$1"; shift
  local overrides task_arn log_config log_group log_prefix task_id stream

  overrides=$(jq -nc --arg n "$CONTAINER" --args '{
    containerOverrides: [{
      name: $n,
      command: $ARGS.positional,
      environment: [{ name: "DATABASE_RUN_MIGRATIONS", value: "false" }]
    }]
  }' "$@")

  task_arn=$(aws ecs run-task \
    --cluster "$CLUSTER" \
    --task-definition "$TASK_DEF" \
    --launch-type FARGATE \
    --started-by "gha-${label}-${GITHUB_SHA::7}" \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SECURITY_GROUPS],assignPublicIp=$ASSIGN_PUBLIC_IP}" \
    --overrides "$overrides" \
    --query 'tasks[0].taskArn' --output text)

  if [ -z "$task_arn" ] || [ "$task_arn" = "None" ]; then
    echo "::error::ECS did not start the '$label' task. Check the subnets, security groups and task role."
    TASK_EXIT_CODE=1
    TASK_LOG=""
    return 0
  fi

  echo "[$label] task: $task_arn"
  # Fargate cold start plus the work itself; the default waiter allows ~10 minutes.
  aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$task_arn" || true

  TASK_EXIT_CODE=$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$task_arn" \
    --query "tasks[0].containers[?name=='$CONTAINER'].exitCode | [0]" --output text)
  local reason
  reason=$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$task_arn" \
    --query 'tasks[0].stoppedReason' --output text)

  # A task killed before the container ran reports exitCode None rather than a number.
  if [ "$TASK_EXIT_CODE" = "None" ] || [ -z "$TASK_EXIT_CODE" ]; then
    echo "[$label] container did not report an exit code. Stopped reason: $reason"

    # This one is worth naming, because the message AWS returns describes the symptom and
    # not the cause, and there are never any container logs to go with it — the container
    # never started. It means the task landed in a subnet with no route to ECR. Preflight
    # checks for exactly this, so seeing it here usually means the subnet list changed, or
    # a route table did.
    case "$reason" in
      *ResourceInitializationError*)
        echo "::error::The task could not pull its image. It was placed in a subnet with no route to ECR."
        echo "Check MIGRATION_SUBNETS: every subnet needs a default route to an internet gateway or NAT,"
        echo "or ECR interface endpoints. assignPublicIp does nothing without a route to go with it."
        echo "ECS picks one subnet from the list at random, so one bad entry fails deploys intermittently."
        ;;
    esac

    TASK_EXIT_CODE=1
  fi

  # Pull stdout/stderr from wherever the task definition sends its logs.
  log_config=$(aws ecs describe-task-definition --task-definition "$TASK_DEF" \
    --query "taskDefinition.containerDefinitions[?name=='$CONTAINER'].logConfiguration | [0]" --output json)
  log_group=$(echo "$log_config" | jq -r '.options."awslogs-group" // empty')
  log_prefix=$(echo "$log_config" | jq -r '.options."awslogs-stream-prefix" // empty')
  task_id="${task_arn##*/}"

  TASK_LOG=""
  if [ -n "$log_group" ] && [ -n "$log_prefix" ]; then
    stream="${log_prefix}/${CONTAINER}/${task_id}"
    TASK_LOG=$(aws logs get-log-events --log-group-name "$log_group" --log-stream-name "$stream" \
      --limit 200 --start-from-head --query 'events[].message' --output text 2>/dev/null || true)
  fi

  if [ -n "$TASK_LOG" ]; then
    echo "----- [$label] output -----"
    echo "$TASK_LOG"
    echo "---------------------------"
  else
    echo "[$label] no log output retrieved (group '$log_group', stream prefix '$log_prefix')."
  fi

  echo "[$label] exit code: $TASK_EXIT_CODE"
}
