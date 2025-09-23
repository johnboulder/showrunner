# Showrunner Authentication & Configuration Setup

## Overview

Your Showrunner application now has a complete OIDC/OAuth2 authentication system integrated with AWS Cognito and DynamoDB for storing user configurations. This setup provides:

- **AWS Cognito User Pool** for user authentication
- **OAuth2/OIDC** flow with hosted UI
- **DynamoDB** for storing user configurations
- **Protected routes** that require authentication
- **Type-safe** configuration management service

## What's Been Implemented

### 1. Authentication Infrastructure (CloudFormation)

- **Cognito User Pool** with email-based authentication
- **Cognito Identity Pool** for AWS resource access
- **DynamoDB table** for user configurations with proper IAM permissions
- **OAuth domain** for hosted authentication UI

### 2. Frontend Components

- **AuthContext** - React context for managing authentication state
- **ProtectedRoute** - Component wrapper for authentication guards
- **LoginPage** - Sign-in interface
- **Updated NavBar** - Authentication-aware navigation with user dropdown
- **Configuration Service** - Type-safe DynamoDB operations

### 3. Protected Pages

All routes (`/shows`, `/schedule`, `/contacts`, `/profile`) now require authentication:

- Users are redirected to login if not authenticated
- Profile page includes full configuration management demo
- Navigation is contextual based on authentication state

## Quick Start

### 1. Deploy AWS Infrastructure

```bash
# Deploy development environment
npm run deploy:dev

# This creates:
# - Cognito User Pool & Identity Pool
# - DynamoDB configurations table
# - ECS infrastructure for your app
```

### 2. Configure Environment Variables

After deployment, update `.env.development` with the CloudFormation outputs:

```bash
# Get the outputs from your deployed stack
aws cloudformation describe-stacks --stack-name showrunner-dev --query 'Stacks[0].Outputs'

# Update .env.development with:
VITE_USER_POOL_ID=us-east-1_XXXXXXXXX
VITE_USER_POOL_CLIENT_ID=your-client-id
VITE_IDENTITY_POOL_ID=us-east-1:uuid-here
VITE_OAUTH_DOMAIN=showrunner-dev-auth-123456789.auth.us-east-1.amazoncognito.com
VITE_CONFIGURATIONS_TABLE=showrunner-dev-configurations
```

### 3. Test Locally

```bash
npm run dev
```

Visit `http://localhost:3000` and you'll see:

- Landing page with sign-in option
- Authentication flow via Cognito hosted UI
- Protected pages requiring login
- Profile page with configuration management

### 4. Create Test User

You can create users via AWS Console or CLI:

```bash
aws cognito-idp admin-create-user \
  --user-pool-id YOUR_USER_POOL_ID \
  --username testuser@example.com \
  --user-attributes Name=email,Value=testuser@example.com \
  --temporary-password TempPass123! \
  --message-action SUPPRESS
```

## Configuration Management

The profile page demonstrates the DynamoDB integration with:

- **Create configurations** - Store JSON data with user isolation
- **View configurations** - List all user configurations
- **Delete configurations** - Remove configurations
- **Type safety** - Full TypeScript support

Example configuration creation:

```typescript
await configurationService.createConfiguration(userId, {
  configId: 'my-show-preferences',
  configType: 'show-settings',
  name: 'My Show Preferences',
  data: {
    defaultGenre: 'comedy',
    autoPlay: true,
    volume: 0.8,
  },
});
```

## Security Features

- **User isolation** - DynamoDB enforces user can only access their own data
- **JWT tokens** - Automatic token management via Amplify
- **Route protection** - All sensitive routes require authentication
- **Secure headers** - Production-ready security configuration

## Deployment to Production

1. **Deploy infrastructure:**

   ```bash
   npm run deploy:prod
   ```

2. **Build and push Docker image:**

   ```bash
   npm run docker:build
   npm run docker:push -- -r YOUR_ECR_URI
   ```

3. **Update domain configuration** in CloudFormation for SSL/custom domains

## Architecture Benefits

- **Scalable** - Serverless DynamoDB and Cognito scale automatically
- **Secure** - Industry-standard OAuth2/OIDC with AWS security
- **Cost-effective** - Pay-per-use pricing model
- **Maintainable** - Clean separation of concerns with TypeScript
- **Production-ready** - Includes monitoring, logging, and error handling

## Next Steps

You can now extend this foundation to:

- Add more configuration types for different app features
- Implement user preferences and settings
- Add social login providers to Cognito
- Create admin interfaces for user management
- Add real-time features with DynamoDB Streams

The authentication system is fully functional and ready for development!
