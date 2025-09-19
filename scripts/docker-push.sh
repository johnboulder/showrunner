#!/bin/bash

# Docker Build and Push Script for AWS ECR
set -e

# Default values
AWS_REGION="us-east-1"
ECR_REPOSITORY=""
IMAGE_TAG="latest"
AWS_PROFILE=""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

usage() {
    echo "Usage: $0 [OPTIONS]"
    echo "Options:"
    echo "  -r, --repository      ECR repository URI [required]"
    echo "  -t, --tag            Image tag [default: latest]"
    echo "  -g, --region         AWS region [default: us-east-1]"
    echo "  -p, --profile        AWS profile [optional]"
    echo "  -h, --help           Show this help message"
    echo ""
    echo "Example:"
    echo "  $0 -r 123456789012.dkr.ecr.us-east-1.amazonaws.com/dev-showrunner"
}

log() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -r|--repository)
            ECR_REPOSITORY="$2"
            shift 2
            ;;
        -t|--tag)
            IMAGE_TAG="$2"
            shift 2
            ;;
        -g|--region)
            AWS_REGION="$2"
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
if [ -z "$ECR_REPOSITORY" ]; then
    error "ECR repository URI is required"
    usage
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

# Extract account ID and repository name from URI
ACCOUNT_ID=$(echo "$ECR_REPOSITORY" | cut -d'.' -f1)
REPO_NAME=$(echo "$ECR_REPOSITORY" | cut -d'/' -f2)

log "Building Docker image..."
docker build -t "$REPO_NAME:$IMAGE_TAG" .

log "Tagging image for ECR..."
docker tag "$REPO_NAME:$IMAGE_TAG" "$ECR_REPOSITORY:$IMAGE_TAG"

log "Logging into ECR..."
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"

log "Pushing image to ECR..."
docker push "$ECR_REPOSITORY:$IMAGE_TAG"

log "Docker image pushed successfully!"
log "Image URI: $ECR_REPOSITORY:$IMAGE_TAG"
