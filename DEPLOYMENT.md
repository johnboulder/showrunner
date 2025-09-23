# AWS CloudFormation Deployment Guide

This guide walks you through deploying the Showrunner React application to AWS using CloudFormation.

## Prerequisites

1. **AWS CLI installed and configured**

   ```bash
   aws configure
   ```

2. **Docker installed**
   - Required for building and pushing container images

3. **Required AWS permissions**
   - CloudFormation full access
   - ECR full access
   - ECS full access
   - VPC management
   - IAM role creation
   - Application Load Balancer management

## Architecture Overview

The CloudFormation setup creates:

- **VPC** with public/private subnets across 2 AZs
- **Application Load Balancer** for high availability
- **ECS Fargate** cluster for containerized deployment
- **ECR repository** for Docker images
- **Auto Scaling** based on CPU utilization
- **CloudWatch Logs** for monitoring

## Deployment Steps

### 1. Deploy Infrastructure

**Development Environment:**

```bash
npm run deploy:dev
```

**Staging Environment:**

```bash
npm run deploy:staging
```

**Production Environment:**

```bash
npm run deploy:prod
```

**Custom deployment with domain:**

```bash
./scripts/deploy.sh -s showrunner-prod -e prod -d yourdomain.com -c arn:aws:acm:us-east-1:123456789012:certificate/your-cert-id
```

### 2. Build and Push Docker Image

After infrastructure deployment, get the ECR repository URI from the CloudFormation outputs:

```bash
# Build the Docker image
npm run docker:build

# Push to ECR (replace with your actual ECR URI)
npm run docker:push -- -r 123456789012.dkr.ecr.us-east-1.amazonaws.com/dev-showrunner
```

### 3. Update ECS Service

The ECS service will automatically pull the latest image. To force a deployment:

```bash
aws ecs update-service --cluster dev-showrunner-cluster --service dev-showrunner-service --force-new-deployment
```

## Environment Variables

You can add environment variables to your ECS task definition in `cloudformation/ecs.yaml`:

```yaml
Environment:
  - Name: NODE_ENV
    Value: production
  - Name: API_URL
    Value: https://api.yourdomain.com
  - Name: DATABASE_URL
    Value: !Ref DatabaseConnectionString
```

## SSL/HTTPS Setup

For production deployments with custom domains:

1. **Request SSL certificate in AWS Certificate Manager**
2. **Create Route 53 hosted zone** (if using Route 53)
3. **Deploy with certificate ARN:**
   ```bash
   ./scripts/deploy.sh -s showrunner-prod -e prod -d yourdomain.com -c arn:aws:acm:us-east-1:123456789012:certificate/your-cert-id
   ```

## Monitoring and Logs

- **CloudWatch Logs:** `/ecs/{environment}-showrunner`
- **ECS Console:** Monitor service health and scaling
- **ALB Target Groups:** Check application health

## Scaling Configuration

The setup includes auto-scaling based on CPU utilization:

- **Target CPU:** 70%
- **Min instances:** 2
- **Max instances:** 10

## Cost Optimization

- Uses **Fargate Spot** for cost savings (80% Spot, 20% regular)
- **Log retention:** 14 days
- **ECR lifecycle:** Keeps last 10 images

## Troubleshooting

### Common Issues

1. **ECS tasks failing to start:**
   - Check CloudWatch logs
   - Verify ECR image exists
   - Check security group rules

2. **ALB health checks failing:**
   - Ensure application listens on port 3000
   - Verify health check path returns 200

3. **ECR push failures:**
   - Run `npm run aws:login` to authenticate
   - Check IAM permissions

### Useful Commands

```bash
# Validate CloudFormation template
npm run validate:cloudformation

# Check stack status
aws cloudformation describe-stacks --stack-name showrunner-dev

# View ECS service logs
aws logs tail /ecs/dev-showrunner --follow

# Force ECS deployment
aws ecs update-service --cluster dev-showrunner-cluster --service dev-showrunner-service --force-new-deployment
```

## Cleanup

To remove all AWS resources:

```bash
aws cloudformation delete-stack --stack-name showrunner-dev
```

**Warning:** This will delete all resources including data. Make sure to backup any important data first.
