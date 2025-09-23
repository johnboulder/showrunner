#!/bin/bash

# CloudFormation Stack Cleanup Script
ENVIRONMENT=${1:-dev}
STACK_PREFIX="showrunner-$ENVIRONMENT"
REGION=${AWS_DEFAULT_REGION:-us-east-1}

echo "🧹 Cleaning up failed CloudFormation stacks for environment: $ENVIRONMENT"
echo "📍 Region: $REGION"
echo ""

# Function to delete stack if it exists and is in a failed state
cleanup_stack() {
    local stack_name=$1
    local status=$(aws cloudformation describe-stacks \
        --stack-name "$stack_name" \
        --region "$REGION" \
        --query 'Stacks[0].StackStatus' \
        --output text 2>/dev/null || echo "DOES_NOT_EXIST")

    if [ "$status" != "DOES_NOT_EXIST" ]; then
        echo "📦 Stack $stack_name status: $status"

        if [[ "$status" == *"FAILED"* ]] || [[ "$status" == *"ROLLBACK"* ]]; then
            echo "🗑️  Deleting failed stack: $stack_name"
            aws cloudformation delete-stack --stack-name "$stack_name" --region "$REGION"

            echo "⏳ Waiting for stack deletion to complete..."
            aws cloudformation wait stack-delete-complete --stack-name "$stack_name" --region "$REGION"
            echo "✅ Stack $stack_name deleted successfully"
        else
            echo "ℹ️  Stack $stack_name is in good state ($status), skipping deletion"
        fi
    else
        echo "ℹ️  Stack $stack_name does not exist"
    fi
    echo ""
}

# Clean up stacks in reverse dependency order
cleanup_stack "$STACK_PREFIX-ecs"
cleanup_stack "$STACK_PREFIX-auth"
cleanup_stack "$STACK_PREFIX-vpc"
cleanup_stack "$STACK_PREFIX"

echo "🎉 Cleanup completed!"
echo ""
echo "💡 You can now retry deployment with: npm run deploy:dev"
