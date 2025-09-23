#!/bin/bash

# CloudFormation Stack Debugging Script
ENVIRONMENT=${1:-dev}
STACK_PREFIX="showrunner-$ENVIRONMENT"
REGION=${AWS_DEFAULT_REGION:-us-east-1}

echo "🔍 Debugging CloudFormation stacks for environment: $ENVIRONMENT"
echo "📍 Region: $REGION"
echo ""

# Function to show detailed stack information
debug_stack() {
    local stack_name=$1
    echo "========================================"
    echo "📦 Stack: $stack_name"
    echo "========================================"

    # Get stack status
    local status=$(aws cloudformation describe-stacks \
        --stack-name "$stack_name" \
        --region "$REGION" \
        --query 'Stacks[0].StackStatus' \
        --output text 2>/dev/null || echo "DOES_NOT_EXIST")

    echo "📊 Status: $status"

    if [ "$status" != "DOES_NOT_EXIST" ]; then
        echo ""
        echo "🕒 Recent Events (last 15):"
        aws cloudformation describe-stack-events \
            --stack-name "$stack_name" \
            --region "$REGION" \
            --max-items 15 \
            --query 'StackEvents[].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' \
            --output table

        echo ""
        echo "❌ Failed Resources:"
        aws cloudformation describe-stack-events \
            --stack-name "$stack_name" \
            --region "$REGION" \
            --query 'StackEvents[?contains(ResourceStatus, `FAILED`)].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' \
            --output table

        echo ""
        echo "🔄 In Progress Resources:"
        aws cloudformation describe-stack-events \
            --stack-name "$stack_name" \
            --region "$REGION" \
            --query 'StackEvents[?contains(ResourceStatus, `IN_PROGRESS`)].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId]' \
            --output table

        echo ""
        echo "📋 Stack Resources Summary:"
        aws cloudformation describe-stack-resources \
            --stack-name "$stack_name" \
            --region "$REGION" \
            --query 'StackResources[].[ResourceType,LogicalResourceId,ResourceStatus,ResourceStatusReason]' \
            --output table
    else
        echo "❌ Stack does not exist"
    fi
    echo ""
}

# Debug all related stacks
debug_stack "$STACK_PREFIX-vpc"
debug_stack "$STACK_PREFIX-auth"
debug_stack "$STACK_PREFIX-ecs"
debug_stack "$STACK_PREFIX"

echo "🛠️  Troubleshooting Tips:"
echo "1. Check AWS credentials: aws sts get-caller-identity"
echo "2. Verify region: aws configure get region"
echo "3. Check CloudFormation console: https://$REGION.console.aws.amazon.com/cloudformation/"
echo "4. Delete failed stacks: npm run deploy:cleanup"
echo "5. Enable debug mode: DEBUG=true npm run deploy:dev"
echo "6. Validate templates: npm run validate:cloudformation"
