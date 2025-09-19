#!/bin/bash

# Showrunner CloudFormation Deployment Script
set -e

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
NC='\033[0m' # No Color

usage() {
    echo "Usage: $0 [OPTIONS]"
    echo "Options:"
    echo "  -e, --environment     Environment (dev|staging|prod) [default: dev]"
    echo "  -s, --stack-name      CloudFormation stack name [required]"
    echo "  -r, --region          AWS region [default: us-east-1]"
    echo "  -d, --domain          Custom domain name [optional]"
    echo "  -c, --certificate     SSL certificate ARN [optional]"
    echo "  -p, --profile         AWS profile [optional]"
    echo "  -h, --help            Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 -s showrunner-dev -e dev"
    echo "  $0 -s showrunner-prod -e prod -d example.com -c arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012"
}

log() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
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

# Validate required parameters
if [ -z "$STACK_NAME" ]; then
    error "Stack name is required"
    usage
    exit 1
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
log "Using AWS region: $AWS_REGION"

log "Starting deployment for environment: $ENVIRONMENT"
log "Stack name: $STACK_NAME"

# Create S3 bucket for CloudFormation templates
BUCKET_NAME="${STACK_NAME}-cloudformation-bucket"
log "Creating S3 bucket for CloudFormation templates: $BUCKET_NAME"

# Check if bucket exists, create if it doesn't
if ! aws s3 ls "s3://$BUCKET_NAME" 2>/dev/null; then
    if [ "$AWS_REGION" = "us-east-1" ]; then
        aws s3 mb "s3://$BUCKET_NAME" --region "$AWS_REGION"
    else
        aws s3 mb "s3://$BUCKET_NAME" --region "$AWS_REGION" --create-bucket-configuration LocationConstraint="$AWS_REGION"
    fi
    log "Created S3 bucket: $BUCKET_NAME"
else
    log "S3 bucket already exists: $BUCKET_NAME"
fi

# Upload CloudFormation templates to S3
log "Uploading CloudFormation templates to S3..."
aws s3 cp cloudformation/vpc.yaml "s3://$BUCKET_NAME/vpc.yaml"
aws s3 cp cloudformation/ecs.yaml "s3://$BUCKET_NAME/ecs.yaml"
log "Templates uploaded successfully"

# Prepare CloudFormation parameters
PARAMETERS="ParameterKey=Environment,ParameterValue=$ENVIRONMENT"

if [ -n "$DOMAIN_NAME" ]; then
    PARAMETERS="$PARAMETERS ParameterKey=DomainName,ParameterValue=$DOMAIN_NAME"
fi

if [ -n "$CERTIFICATE_ARN" ]; then
    PARAMETERS="$PARAMETERS ParameterKey=CertificateArn,ParameterValue=$CERTIFICATE_ARN"
fi

# Deploy or update the stack
log "Deploying CloudFormation stack..."
if aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$AWS_REGION" 2>/dev/null; then
    log "Updating existing stack: $STACK_NAME"
    aws cloudformation update-stack \
        --stack-name "$STACK_NAME" \
        --template-body file://cloudformation/main.yaml \
        --parameters $PARAMETERS \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION"

    log "Waiting for stack update to complete..."
    aws cloudformation wait stack-update-complete --stack-name "$STACK_NAME" --region "$AWS_REGION"
else
    log "Creating new stack: $STACK_NAME"
    aws cloudformation create-stack \
        --stack-name "$STACK_NAME" \
        --template-body file://cloudformation/main.yaml \
        --parameters $PARAMETERS \
        --capabilities CAPABILITY_IAM \
        --region "$AWS_REGION"

    log "Waiting for stack creation to complete..."
    aws cloudformation wait stack-create-complete --stack-name "$STACK_NAME" --region "$AWS_REGION"
fi

# Get stack outputs
log "Getting stack outputs..."
ECR_URI=$(aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`ECRRepositoryURI`].OutputValue' --output text)
APP_URL=$(aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$AWS_REGION" --query 'Stacks[0].Outputs[?OutputKey==`ApplicationURL`].OutputValue' --output text)

log "CloudFormation deployment completed successfully!"
log "ECR Repository URI: $ECR_URI"
log "Application URL: $APP_URL"

echo ""
echo "Next steps:"
echo "1. Build and push your Docker image to ECR:"
echo "   npm run docker:build"
echo "   npm run docker:push"
echo "2. Update your ECS service to use the new image"
echo "3. Access your application at: $APP_URL"
