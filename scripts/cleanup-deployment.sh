#!/bin/bash

# Showrunner AWS Resources Cleanup Script
# This script deletes all AWS resources created by the deployment scripts
set -e

# Default values
ENVIRONMENT="dev"
STACK_NAME=""
AWS_REGION="us-east-1"
AWS_PROFILE=""
FORCE_DELETE="false"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Enhanced logging functions
log() {
    echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

debug() {
    echo -e "${CYAN}[DEBUG]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

step() {
    echo -e "${BLUE}[STEP]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

# Function to show usage
usage() {
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "OPTIONS:"
    echo "  -e, --environment    Environment to clean up (dev, staging, prod) [default: dev]"
    echo "  -s, --stack-name     Base stack name [default: showrunner-{environment}]"
    echo "  -r, --region         AWS region [default: us-east-1]"
    echo "  -p, --profile        AWS profile to use"
    echo "  -f, --force          Skip confirmation prompts"
    echo "  -h, --help           Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0                           # Clean up dev environment"
    echo "  $0 -e staging                # Clean up staging environment"
    echo "  $0 -e prod -f                # Force clean up prod environment"
    echo ""
}

# Function to check prerequisites
check_prerequisites() {
    step "Checking prerequisites..."

    # Check AWS CLI
    if ! command -v aws &> /dev/null; then
        error "AWS CLI is not installed. Please install it first."
        exit 1
    fi
    log "AWS CLI found: $(aws --version)"

    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        error "AWS credentials not configured or invalid"
        echo "Please run: aws configure"
        exit 1
    fi

    local caller_identity=$(aws sts get-caller-identity)
    log "AWS Identity verified: $(echo $caller_identity | jq -r '.Arn // .UserId' 2>/dev/null || echo 'Unknown')"

    # Check region
    local current_region=$(aws configure get region)
    if [ -z "$current_region" ]; then
        warn "No default region configured, using: $AWS_REGION"
    else
        log "AWS Region: $current_region"
    fi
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

# Function to list stack resources
list_stack_resources() {
    local stack_name=$1

    step "Resources in stack $stack_name:"
    if aws cloudformation list-stack-resources \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackResourceSummaries[].[LogicalResourceId,ResourceType,ResourceStatus]' \
        --output table 2>/dev/null; then
        echo ""
    else
        warn "Could not retrieve resources for stack $stack_name"
    fi
}

# Function to wait for stack deletion
wait_for_stack_deletion() {
    local stack_name=$1

    step "Waiting for stack deletion to complete: $stack_name"

    # Start monitoring in background
    {
        while true; do
            local status=$(get_stack_status "$stack_name")
            debug "Current status: $status"

            if [ "$status" = "DOES_NOT_EXIST" ] || [[ "$status" == *"DELETE_COMPLETE"* ]]; then
                break
            elif [[ "$status" == *"DELETE_FAILED"* ]]; then
                error "Stack deletion failed for $stack_name"
                return 1
            fi
            sleep 10
        done
    } &
    local monitor_pid=$!

    # Wait for the actual CloudFormation operation
    if aws cloudformation wait stack-delete-complete --stack-name "$stack_name" --region "$AWS_REGION" 2>/dev/null; then
        kill $monitor_pid 2>/dev/null || true
        log "Stack deletion completed successfully: $stack_name"
        return 0
    else
        kill $monitor_pid 2>/dev/null || true
        local status=$(get_stack_status "$stack_name")
        if [ "$status" = "DOES_NOT_EXIST" ]; then
            log "Stack already deleted: $stack_name"
            return 0
        else
            error "Stack deletion failed for $stack_name (Status: $status)"
            return 1
        fi
    fi
}

# Function to empty and delete S3 buckets (if any exist)
cleanup_s3_buckets() {
    step "Checking for S3 buckets to clean up..."

    # Look for buckets with our stack tags
    local buckets=$(aws s3api list-buckets --query 'Buckets[].Name' --output text 2>/dev/null || echo "")

    if [ -n "$buckets" ]; then
        for bucket in $buckets; do
            # Check if bucket has our project tags
            local tags=$(aws s3api get-bucket-tagging --bucket "$bucket" --query 'TagSet[?Key==`Project`].Value' --output text 2>/dev/null || echo "")
            if [[ "$tags" == *"showrunner"* ]]; then
                warn "Found S3 bucket with showrunner tag: $bucket"
                if [ "$FORCE_DELETE" = "true" ]; then
                    log "Emptying and deleting S3 bucket: $bucket"
                    aws s3 rm "s3://$bucket" --recursive 2>/dev/null || true
                    aws s3api delete-bucket --bucket "$bucket" 2>/dev/null || true
                else
                    echo "To delete this bucket, run: aws s3 rm s3://$bucket --recursive && aws s3api delete-bucket --bucket $bucket"
                fi
            fi
        done
    else
        log "No S3 buckets found"
    fi
}

# Function to clean up ECR repositories
cleanup_ecr_repositories() {
    step "Checking for ECR repositories to clean up..."

    local repo_name="${ENVIRONMENT}-showrunner"

    if aws ecr describe-repositories --repository-names "$repo_name" --region "$AWS_REGION" &>/dev/null; then
        warn "Found ECR repository: $repo_name"

        if [ "$FORCE_DELETE" = "true" ]; then
            log "Deleting ECR repository: $repo_name"
            aws ecr delete-repository --repository-name "$repo_name" --region "$AWS_REGION" --force 2>/dev/null || true
        else
            echo "To delete this repository, run: aws ecr delete-repository --repository-name $repo_name --region $AWS_REGION --force"
        fi
    else
        log "No ECR repository found for: $repo_name"
    fi
}

# Function to delete CloudFormation stack
delete_stack() {
    local stack_name=$1
    local status=$(get_stack_status "$stack_name")

    if [ "$status" = "DOES_NOT_EXIST" ]; then
        log "Stack does not exist: $stack_name"
        return 0
    fi

    step "Deleting CloudFormation stack: $stack_name"
    log "Current status: $status"

    # Show resources that will be deleted
    if [ "$FORCE_DELETE" != "true" ]; then
        list_stack_resources "$stack_name"
    fi

    # Delete the stack
    if aws cloudformation delete-stack --stack-name "$stack_name" --region "$AWS_REGION"; then
        log "Stack deletion initiated: $stack_name"
        wait_for_stack_deletion "$stack_name"
    else
        error "Failed to initiate stack deletion: $stack_name"
        return 1
    fi
}

# Function to show confirmation prompt
confirm_deletion() {
    if [ "$FORCE_DELETE" = "true" ]; then
        return 0
    fi

    echo ""
    warn "⚠️  WARNING: This will delete ALL AWS resources for the $ENVIRONMENT environment!"
    echo ""
    echo "The following stacks will be deleted:"
    echo "  • $ECS_STACK_NAME (ECS cluster, load balancer, security groups)"
    echo "  • $AUTH_STACK_NAME (Cognito user pool, DynamoDB tables, IAM roles)"
    echo "  • $VPC_STACK_NAME (VPC, subnets, internet gateway)"
    echo ""
    echo "Additional resources that may be cleaned up:"
    echo "  • ECR repository: ${ENVIRONMENT}-showrunner"
    echo "  • S3 buckets tagged with Project=showrunner"
    echo ""

    read -p "Are you sure you want to continue? (type 'yes' to confirm): " confirm
    if [ "$confirm" != "yes" ]; then
        log "Cleanup cancelled."
        exit 0
    fi
    echo ""
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -e|--environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        -s|--stack-name)
            STACK_NAME="$2"
            shift 2
            ;;
        -r|--region)
            AWS_REGION="$2"
            shift 2
            ;;
        -p|--profile)
            AWS_PROFILE="$2"
            shift 2
            ;;
        -f|--force)
            FORCE_DELETE="true"
            shift
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            error "Unknown option $1"
            usage
            exit 1
            ;;
    esac
done

# Set default stack name if not provided
if [ -z "$STACK_NAME" ]; then
    STACK_NAME="showrunner-$ENVIRONMENT"
fi

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|prod)$ ]]; then
    error "Environment must be one of: dev, staging, prod"
    exit 1
fi

# Set AWS profile if provided
if [ -n "$AWS_PROFILE" ]; then
    export AWS_PROFILE="$AWS_PROFILE"
    log "Using AWS profile: $AWS_PROFILE"
fi

# Set AWS region
export AWS_DEFAULT_REGION="$AWS_REGION"

# Define stack names (same as deploy.sh)
VPC_STACK_NAME="$STACK_NAME-vpc"
AUTH_STACK_NAME="$STACK_NAME-auth"
ECS_STACK_NAME="$STACK_NAME-ecs"

step "Starting cleanup for environment: $ENVIRONMENT"
log "Base stack name: $STACK_NAME"
log "AWS Region: $AWS_REGION"

# Run prerequisite checks
check_prerequisites

# Show confirmation prompt
confirm_deletion

# Check which stacks exist
step "Checking existing stacks..."
vpc_status=$(get_stack_status "$VPC_STACK_NAME")
auth_status=$(get_stack_status "$AUTH_STACK_NAME")
ecs_status=$(get_stack_status "$ECS_STACK_NAME")

log "Stack statuses:"
log "  VPC Stack ($VPC_STACK_NAME): $vpc_status"
log "  Auth Stack ($AUTH_STACK_NAME): $auth_status"
log "  ECS Stack ($ECS_STACK_NAME): $ecs_status"

# Clean up resources in reverse order (opposite of deployment)
cleanup_failed=false

# 1. Delete ECS Stack first (depends on VPC and Auth)
if [ "$ecs_status" != "DOES_NOT_EXIST" ]; then
    if ! delete_stack "$ECS_STACK_NAME"; then
        cleanup_failed=true
        error "Failed to delete ECS stack"
    fi
else
    log "ECS stack does not exist: $ECS_STACK_NAME"
fi

# 2. Clean up ECR repositories
cleanup_ecr_repositories

# 3. Delete Auth Stack (independent, but ECS might depend on it)
if [ "$auth_status" != "DOES_NOT_EXIST" ]; then
    if ! delete_stack "$AUTH_STACK_NAME"; then
        cleanup_failed=true
        error "Failed to delete Auth stack"
    fi
else
    log "Auth stack does not exist: $AUTH_STACK_NAME"
fi

# 4. Delete VPC Stack last (other stacks depend on this)
if [ "$vpc_status" != "DOES_NOT_EXIST" ]; then
    if ! delete_stack "$VPC_STACK_NAME"; then
        cleanup_failed=true
        error "Failed to delete VPC stack"
    fi
else
    log "VPC stack does not exist: $VPC_STACK_NAME"
fi

# 5. Clean up any remaining S3 buckets
cleanup_s3_buckets

# Final status
echo ""
if [ "$cleanup_failed" = "true" ]; then
    error "⚠️  Cleanup completed with errors!"
    echo ""
    echo "Some stacks may have failed to delete. Common reasons:"
    echo "  • Resources have dependencies that prevent deletion"
    echo "  • S3 buckets are not empty"
    echo "  • Security groups are still in use"
    echo ""
    echo "Check the AWS CloudFormation console for detailed error messages:"
    echo "https://$AWS_REGION.console.aws.amazon.com/cloudformation/"
    echo ""
    echo "You may need to manually clean up remaining resources and retry."
    exit 1
else
    log "✅ Cleanup completed successfully!"
    echo ""
    log "All AWS resources for environment '$ENVIRONMENT' have been deleted."
    echo ""
    echo "Verify cleanup in the AWS Console:"
    echo "  • CloudFormation: https://$AWS_REGION.console.aws.amazon.com/cloudformation/"
    echo "  • ECS: https://$AWS_REGION.console.aws.amazon.com/ecs/"
    echo "  • Cognito: https://$AWS_REGION.console.aws.amazon.com/cognito/"
    echo "  • VPC: https://$AWS_REGION.console.aws.amazon.com/vpc/"
    echo "  • ECR: https://$AWS_REGION.console.aws.amazon.com/ecr/"
fi
