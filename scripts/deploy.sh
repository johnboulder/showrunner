#!/bin/bash

# Showrunner CloudFormation Deployment Script with Enhanced Debugging
set -e

# Enable debug mode if DEBUG environment variable is set
if [ "${DEBUG:-}" = "true" ]; then
    set -x
fi

# Default values
ENVIRONMENT="dev"
STACK_NAME=""
AWS_REGION="us-east-1"
DOMAIN_NAME=""
CERTIFICATE_ARN=""
AWS_PROFILE=""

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
    if [ "${DEBUG:-}" = "true" ]; then
        echo -e "${CYAN}[DEBUG]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
    fi
}

step() {
    echo -e "${BLUE}[STEP]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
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
    log "AWS Identity verified: $(echo $caller_identity | jq -r '.Arn // .UserId')"

    # Check region
    local current_region=$(aws configure get region)
    if [ -z "$current_region" ]; then
        warn "No default region configured, using: $AWS_REGION"
    else
        log "AWS Region: $current_region"
    fi

    # Check if CloudFormation templates exist
    for template in cloudformation/vpc.yaml cloudformation/ecs.yaml cloudformation/auth.yaml cloudformation/main.yaml; do
        if [ ! -f "$template" ]; then
            error "Required template not found: $template"
            exit 1
        fi
        debug "Found template: $template"
    done
    log "All CloudFormation templates found"
}

# Function to validate CloudFormation templates
validate_templates() {
    step "Validating CloudFormation templates..."

    for template in cloudformation/vpc.yaml cloudformation/ecs.yaml cloudformation/auth.yaml cloudformation/main.yaml; do
        log "Validating $template..."
        if ! aws cloudformation validate-template --template-body "file://$template" >/dev/null 2>&1; then
            error "Template validation failed for $template"
            aws cloudformation validate-template --template-body "file://$template" || true
            exit 1
        fi
        debug "✓ $template is valid"
    done
    log "All CloudFormation templates are valid"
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

# Function to show stack events for debugging
show_stack_events() {
    local stack_name=$1
    local num_events=${2:-10}

    step "Recent CloudFormation events for $stack_name:"
    if aws cloudformation describe-stack-events \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --max-items $num_events \
        --query 'StackEvents[].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' \
        --output table 2>/dev/null; then
        echo ""
    else
        warn "Could not retrieve stack events for $stack_name"
    fi
}

# Function to show failed resources
show_failed_resources() {
    local stack_name=$1

    step "Failed resources in $stack_name:"
    if aws cloudformation describe-stack-events \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackEvents[?contains(ResourceStatus, `FAILED`)].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' \
        --output table 2>/dev/null; then
        echo ""
    else
        debug "No failed resources found or stack doesn't exist"
    fi
}

# Function to wait for stack operation with progress
wait_for_stack() {
    local stack_name=$1
    local operation=$2
    local wait_condition=$3

    step "Waiting for $operation to complete for $stack_name..."

    # Start monitoring in background
    {
        while true; do
            local status=$(get_stack_status "$stack_name")
            debug "Current status: $status"

            if [[ "$status" == *"COMPLETE"* ]] || [[ "$status" == *"FAILED"* ]] || [ "$status" = "DOES_NOT_EXIST" ]; then
                break
            fi
            sleep 10
        done
    } &
    local monitor_pid=$!

    # Wait for the actual CloudFormation operation
    if aws cloudformation wait "$wait_condition" --stack-name "$stack_name" --region "$AWS_REGION"; then
        kill $monitor_pid 2>/dev/null || true
        log "$operation completed successfully for $stack_name"
        return 0
    else
        kill $monitor_pid 2>/dev/null || true
        error "$operation failed for $stack_name"
        show_stack_events "$stack_name" 20
        show_failed_resources "$stack_name"
        return 1
    fi
}

# Error handling function
handle_deployment_error() {
    local stack_name=$1
    local operation=$2

    error "Deployment failed during $operation for $stack_name"
    echo ""
    show_stack_events "$stack_name" 20
    show_failed_resources "$stack_name"

    echo ""
    error "Troubleshooting steps:"
    echo "1. Check the errors above for specific failure reasons"
    echo "2. Review the CloudFormation console: https://$AWS_REGION.console.aws.amazon.com/cloudformation/"
    echo "3. To clean up and retry: aws cloudformation delete-stack --stack-name $stack_name"
    echo "4. Enable debug mode: DEBUG=true npm run deploy:dev"
    exit 1
}

# Parse command line arguments (simplified for package.json usage)
if [ $# -eq 0 ]; then
    # Called from npm script without arguments, use defaults
    STACK_NAME="showrunner-$ENVIRONMENT"
else
    # Original argument parsing for direct script usage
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
            -d|--domain)
                DOMAIN_NAME="$2"
                shift 2
                ;;
            -c|--certificate)
                CERTIFICATE_ARN="$2"
                shift 2
                ;;
            -p|--profile)
                AWS_PROFILE="$2"
                shift 2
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
fi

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

step "Starting deployment for environment: $ENVIRONMENT"
log "Stack name: $STACK_NAME"
log "AWS Region: $AWS_REGION"

# Run prerequisite checks
check_prerequisites

# Validate templates
validate_templates

# Deploy using individual stacks instead of nested stacks for better debugging
step "Deploying infrastructure stacks individually..."

# 1. Deploy VPC Stack
VPC_STACK_NAME="$STACK_NAME-vpc"
step "Deploying VPC stack: $VPC_STACK_NAME"
vpc_status=$(get_stack_status "$VPC_STACK_NAME")
log "Current VPC stack status: $vpc_status"

if [ "$vpc_status" = "DOES_NOT_EXIST" ]; then
    log "Creating VPC stack..."
    if aws cloudformation create-stack \
        --stack-name "$VPC_STACK_NAME" \
        --template-body file://cloudformation/vpc.yaml \
        --parameters ParameterKey=Environment,ParameterValue="$ENVIRONMENT" \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner; then
        wait_for_stack "$VPC_STACK_NAME" "creation" "stack-create-complete" || handle_deployment_error "$VPC_STACK_NAME" "creation"
    else
        handle_deployment_error "$VPC_STACK_NAME" "creation"
    fi
else
    log "Updating existing VPC stack..."
    if aws cloudformation update-stack \
        --stack-name "$VPC_STACK_NAME" \
        --template-body file://cloudformation/vpc.yaml \
        --parameters ParameterKey=Environment,ParameterValue="$ENVIRONMENT" \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner 2>/dev/null; then
        wait_for_stack "$VPC_STACK_NAME" "update" "stack-update-complete" || handle_deployment_error "$VPC_STACK_NAME" "update"
    else
        log "No changes detected for VPC stack"
    fi
fi

# 2. Deploy Auth Stack
AUTH_STACK_NAME="$STACK_NAME-auth"
step "Deploying Auth stack: $AUTH_STACK_NAME"
auth_status=$(get_stack_status "$AUTH_STACK_NAME")
log "Current Auth stack status: $auth_status"

if [ "$auth_status" = "DOES_NOT_EXIST" ]; then
    log "Creating Auth stack..."
    if aws cloudformation create-stack \
        --stack-name "$AUTH_STACK_NAME" \
        --template-body file://cloudformation/auth.yaml \
        --parameters ParameterKey=Environment,ParameterValue="$ENVIRONMENT" ParameterKey=AppName,ParameterValue=showrunner \
        --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner; then
        wait_for_stack "$AUTH_STACK_NAME" "creation" "stack-create-complete" || handle_deployment_error "$AUTH_STACK_NAME" "creation"
    else
        handle_deployment_error "$AUTH_STACK_NAME" "creation"
    fi
else
    log "Updating existing Auth stack..."
    if aws cloudformation update-stack \
        --stack-name "$AUTH_STACK_NAME" \
        --template-body file://cloudformation/auth.yaml \
        --parameters ParameterKey=Environment,ParameterValue="$ENVIRONMENT" ParameterKey=AppName,ParameterValue=showrunner \
        --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner 2>/dev/null; then
        wait_for_stack "$AUTH_STACK_NAME" "update" "stack-update-complete" || handle_deployment_error "$AUTH_STACK_NAME" "update"
    else
        log "No changes detected for Auth stack"
    fi
fi

# 3. Deploy ECS Stack (using simplified approach)
ECS_STACK_NAME="$STACK_NAME-ecs"
step "Deploying ECS stack: $ECS_STACK_NAME"

# Get VPC outputs for ECS stack
log "Retrieving VPC stack outputs..."
VPC_ID=$(aws cloudformation describe-stacks --stack-name "$VPC_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`VpcId`].OutputValue' --output text)
PUBLIC_SUBNET_1=$(aws cloudformation describe-stacks --stack-name "$VPC_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`PublicSubnet1`].OutputValue' --output text)
PUBLIC_SUBNET_2=$(aws cloudformation describe-stacks --stack-name "$VPC_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`PublicSubnet2`].OutputValue' --output text)
PRIVATE_SUBNET_1=$(aws cloudformation describe-stacks --stack-name "$VPC_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`PrivateSubnet1`].OutputValue' --output text)
PRIVATE_SUBNET_2=$(aws cloudformation describe-stacks --stack-name "$VPC_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`PrivateSubnet2`].OutputValue' --output text)

debug "VPC ID: $VPC_ID"
debug "Public Subnets: $PUBLIC_SUBNET_1, $PUBLIC_SUBNET_2"
debug "Private Subnets: $PRIVATE_SUBNET_1, $PRIVATE_SUBNET_2"

# Prepare ECS parameters
ECS_PARAMETERS="ParameterKey=Environment,ParameterValue=$ENVIRONMENT"
ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=VpcId,ParameterValue=$VPC_ID"
ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=PublicSubnet1,ParameterValue=$PUBLIC_SUBNET_1"
ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=PublicSubnet2,ParameterValue=$PUBLIC_SUBNET_2"
ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=PrivateSubnet1,ParameterValue=$PRIVATE_SUBNET_1"
ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=PrivateSubnet2,ParameterValue=$PRIVATE_SUBNET_2"

if [ -n "$DOMAIN_NAME" ]; then
    ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=DomainName,ParameterValue=$DOMAIN_NAME"
fi

if [ -n "$CERTIFICATE_ARN" ]; then
    ECS_PARAMETERS="$ECS_PARAMETERS ParameterKey=CertificateArn,ParameterValue=$CERTIFICATE_ARN"
fi

ecs_status=$(get_stack_status "$ECS_STACK_NAME")
log "Current ECS stack status: $ecs_status"

if [ "$ecs_status" = "DOES_NOT_EXIST" ]; then
    log "Creating ECS stack..."
    if aws cloudformation create-stack \
        --stack-name "$ECS_STACK_NAME" \
        --template-body file://cloudformation/ecs.yaml \
        --parameters $ECS_PARAMETERS \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner; then
        wait_for_stack "$ECS_STACK_NAME" "creation" "stack-create-complete" || handle_deployment_error "$ECS_STACK_NAME" "creation"
    else
        handle_deployment_error "$ECS_STACK_NAME" "creation"
    fi
else
    log "Updating existing ECS stack..."
    if aws cloudformation update-stack \
        --stack-name "$ECS_STACK_NAME" \
        --template-body file://cloudformation/ecs.yaml \
        --parameters $ECS_PARAMETERS \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION" \
        --tags Key=Environment,Value="$ENVIRONMENT" Key=Project,Value=showrunner 2>/dev/null; then
        wait_for_stack "$ECS_STACK_NAME" "update" "stack-update-complete" || handle_deployment_error "$ECS_STACK_NAME" "update"
    else
        log "No changes detected for ECS stack"
    fi
fi

step "Getting deployment outputs..."

# Get stack outputs
log "Auth Stack Outputs:"
aws cloudformation describe-stacks --stack-name "$AUTH_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[*].[OutputKey,OutputValue]' --output table || warn "Could not retrieve Auth stack outputs"

log "ECS Stack Outputs:"
aws cloudformation describe-stacks --stack-name "$ECS_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[*].[OutputKey,OutputValue]' --output table || warn "Could not retrieve ECS stack outputs"

# Get specific outputs for next steps
ECR_URI=$(aws cloudformation describe-stacks --stack-name "$ECS_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`ECRRepositoryURI`].OutputValue' --output text 2>/dev/null || echo "Not available")
APP_URL=$(aws cloudformation describe-stacks --stack-name "$ECS_STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`ApplicationURL`].OutputValue' --output text 2>/dev/null || echo "Not available")

step "Deployment completed successfully! 🎉"
log "ECR Repository URI: $ECR_URI"
log "Application URL: $APP_URL"

echo ""
echo "🔧 Next steps:"
echo "1. Build and push your Docker image to ECR:"
echo "   npm run docker:build"
echo "   npm run docker:push -- -r $ECR_URI"
echo "2. Update your environment variables with the Auth stack outputs"
echo "3. Access your application at: $APP_URL"
echo ""
echo "💡 Pro tip: Run with DEBUG=true for more verbose output"
