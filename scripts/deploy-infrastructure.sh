#!/bin/bash

# Infrastructure-only deployment script
set -e

# Default values
ENVIRONMENT="dev"
AWS_REGION="us-east-1"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() {
    echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

step() {
    echo -e "${BLUE}[STEP]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

# Function to get stack status
get_stack_status() {
    local stack_name=$1
    aws cloudformation describe-stacks \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'Stacks[0].StackStatus' \
        --output text 2>/dev/null || echo "DOES_NOT_EXIST"
}

# Function to wait for stack with timeout
wait_for_stack() {
    local stack_name=$1
    local operation=$2
    local wait_condition=$3
    local timeout_minutes=${4:-30}

    step "Waiting for $operation to complete for $stack_name (timeout: ${timeout_minutes}m)..."

    if timeout ${timeout_minutes}m aws cloudformation wait "$wait_condition" \
        --stack-name "$stack_name" \
        --region "$AWS_REGION"; then
        log "$operation completed successfully for $stack_name"
        return 0
    else
        error "$operation failed or timed out for $stack_name"
        aws cloudformation describe-stack-events \
            --stack-name "$stack_name" \
            --region "$AWS_REGION" \
            --max-items 10 \
            --query 'StackEvents[].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' \
            --output table 2>/dev/null || true
        return 1
    fi
}

STACK_NAME="showrunner-$ENVIRONMENT"

step "Deploying infrastructure for environment: $ENVIRONMENT"

# 1. Deploy VPC Stack (quick, should complete in ~5 minutes)
VPC_STACK_NAME="$STACK_NAME-vpc"
vpc_status=$(get_stack_status "$VPC_STACK_NAME")

if [ "$vpc_status" = "DOES_NOT_EXIST" ]; then
    log "Creating VPC stack..."
    aws cloudformation create-stack \
        --stack-name "$VPC_STACK_NAME" \
        --template-body file://cloudformation/vpc.yaml \
        --parameters ParameterKey=Environment,ParameterValue="$ENVIRONMENT" \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner
    wait_for_stack "$VPC_STACK_NAME" "creation" "stack-create-complete" 10
else
    log "VPC stack already exists with status: $vpc_status"
fi

# 2. Deploy Auth Stack (moderate complexity, ~10 minutes)
AUTH_STACK_NAME="$STACK_NAME-auth"
auth_status=$(get_stack_status "$AUTH_STACK_NAME")

if [ "$auth_status" = "DOES_NOT_EXIST" ]; then
    log "Creating Auth stack..."
    aws cloudformation create-stack \
        --stack-name "$AUTH_STACK_NAME" \
        --template-body file://cloudformation/auth.yaml \
        --parameters ParameterKey=Environment,ParameterValue="$ENVIRONMENT" ParameterKey=AppName,ParameterValue=showrunner \
        --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner
    wait_for_stack "$AUTH_STACK_NAME" "creation" "stack-create-complete" 15
else
    log "Auth stack already exists with status: $auth_status"
fi

log "Infrastructure deployment completed successfully!"
log "Next steps:"
log "1. Build and push your Docker image: npm run docker:build && npm run docker:push"
log "2. Deploy the application: npm run deploy:application"
