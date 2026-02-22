# Data Model: Local Supabase Development Environment

**Feature**: Local Supabase Development Environment  
**Phase**: 1 (Design)  
**Date**: 2026-02-22

## Environment Configuration Schema

### Environment File Structure (.env files)

**`.env.local` (Local Development)**
```env
# Supabase Connection - Local Instance
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0

# Optional: Separate Auth URL for local Docker setup (if needed)
# VITE_SUPABASE_AUTH_URL=http://127.0.0.1:9999

# Environment Identifier
VITE_ENVIRONMENT=local

# Database Management Settings
SUPABASE_ENV=local
SHOW_SUPABASE_LOGS=true
```

**`.env.staging` (Staging Environment)**
```env
# Supabase Connection - Staging Instance
VITE_SUPABASE_URL=https://your-staging-project.supabase.co
VITE_SUPABASE_ANON_KEY=[staging-anon-key]

# Environment Identifier
VITE_ENVIRONMENT=staging

# Database Management Settings
SUPABASE_ENV=staging
SHOW_SUPABASE_LOGS=false
```

**`.env.production` (Production Environment - NEVER COMMITTED)**
```env
# Supabase Connection - Production Instance
VITE_SUPABASE_URL=https://your-prod-project.supabase.co
VITE_SUPABASE_ANON_KEY=[prod-anon-key]

# Environment Identifier
VITE_ENVIRONMENT=production

# Database Management Settings
SUPABASE_ENV=production
SHOW_SUPABASE_LOGS=false
```

**`.env.example` (Template - COMMITTED)**
```env
# Copy this file to .env.local and fill in your environment-specific values
# Different environment templates available as .env.staging, .env.production, etc.

# === LOCAL DEVELOPMENT ===
# For local development with Docker Supabase:
# VITE_SUPABASE_URL=http://127.0.0.1:54321
# VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
# VITE_ENVIRONMENT=local

# === STAGING ===
# For testing against staging Supabase instance:
# VITE_SUPABASE_URL=https://your-staging-project.supabase.co
# VITE_SUPABASE_ANON_KEY=[staging-anon-key-here]
# VITE_ENVIRONMENT=staging

# === PRODUCTION ===
# For production (use only when necessary):
# VITE_SUPABASE_URL=https://your-prod-project.supabase.co
# VITE_SUPABASE_ANON_KEY=[prod-anon-key-here]
# VITE_ENVIRONMENT=production

# Default values for development
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
VITE_ENVIRONMENT=local
```

### Git Configuration for Environment Files

**`.gitignore` (MODIFIED)**
```gitignore
# Environment files with credentials
.env.local
.env.staging
.env.production
.env.*.local

# Supabase local instance
supabase/.temp/
supabase/migrations/data/
```

### Supabase Configuration (supabase/config.toml)

**Configuration Structure**:
```toml
[project]
name = "showrunner"
database_url = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
api_url = "http://127.0.0.1:54321"

[api]
port = 54321
schemas = ["public", "graphql_public"]
max_rows = 1000

[db]
port = 54322
major_version = 15

[realtime]
enabled = true
max_changes_per_second = 100

[auth]
enabled = true
site_url = "http://localhost:5173"
additional_redirect_urls = ["http://localhost:5173/**", "http://localhost:5173"]
jwt_expiry = 3600
enable_signup = true
enable_email_confirmations = false
enable_phone_confirmations = false

[auth.email]
enable_signup = true
enable_confirmations = false
smtp_max_frequency = 2

[storage]
enabled = true
file_size_limit = 52428800

[dashboard]
enabled = true
port = 54323
```

## NPM Scripts Interface

### Scripts Definition (package.json)

```json
{
  "scripts": {
    "db:init": "node scripts/run-platform-script.js supabase/init",
    "db:reset": "node scripts/run-platform-script.js supabase/reset",
    "db:seed": "node scripts/run-platform-script.js supabase/seed",
    "db:migrate": "node scripts/run-platform-script.js supabase/migrate",
    "db:types": "node scripts/run-platform-script.js supabase/types",
    "db:start": "supabase start",
    "db:stop": "supabase stop",
    "db:status": "supabase status",
    "db:check": "node scripts/run-platform-script.js supabase/check-prerequisites",
    "dev": "vite",
    "dev:local": "cross-env SUPABASE_ENV=local npm run dev",
    "dev:staging": "cross-env SUPABASE_ENV=staging npm run dev",
    "dev:production": "cross-env SUPABASE_ENV=production npm run dev"
  }
}
```

### Script Command Reference

| Command | Purpose | Platform | Status |
|---------|---------|----------|--------|
| `npm run db:init` | Initialize local Supabase with migrations and seed data | Cross-platform | NEW |
| `npm run db:reset` | Drop and recreate local database | Cross-platform | NEW |
| `npm run db:seed` | Populate test data into local database | Cross-platform | NEW |
| `npm run db:migrate` | Apply pending migrations without reset | Cross-platform | NEW |
| `npm run db:types` | Generate TypeScript types from schema | Cross-platform | NEW |
| `npm run db:start` | Start local Supabase services | Cross-platform | NEW |
| `npm run db:stop` | Stop local Supabase services | Cross-platform | NEW |
| `npm run db:status` | Check local Supabase service status | Cross-platform | NEW |
| `npm run db:check` | Validate Docker and prerequisites | Cross-platform | NEW |
| `npm run dev` | Start dev server (uses .env.local by default) | Cross-platform | MODIFIED |
| `npm run dev:local` | Start dev server with local database | Cross-platform | NEW |
| `npm run dev:staging` | Start dev server with staging database | Cross-platform | NEW |
| `npm run dev:production` | Start dev server with production database | Cross-platform | NEW |

## Platform-Specific Script Implementation

### Script: Platform Detection Runner (scripts/run-platform-script.js)

**Purpose**: Route script execution to correct platform implementation while hiding platform differences from npm

**Source**:
```javascript
#!/usr/bin/env node
const { execSync } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

// Get script name from command line arguments
const scriptModule = process.argv[2];
if (!scriptModule) {
  console.error('Usage: node run-platform-script.js <script-module>');
  process.exit(1);
}

// Determine platform and script extension
const platform = os.platform();
const isWindows = platform === 'win32';
const scriptExt = isWindows ? '.ps1' : '.sh';
const scriptPath = path.join(__dirname, `${scriptModule}${scriptExt}`);

// Verify script exists
if (!fs.existsSync(scriptPath)) {
  console.error(`❌ Script not found: ${scriptPath}`);
  process.exit(1);
}

// Execute with appropriate shell
try {
  if (isWindows) {
    // PowerShell execution with ExecutionPolicy override
    const psCommand = [
      'powershell',
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', scriptPath
    ].join(' ');
    
    execSync(psCommand, { stdio: 'inherit', shell: true });
  } else {
    // Bash execution
    const bashCommand = `bash "${scriptPath}"`;
    execSync(bashCommand, { stdio: 'inherit', shell: '/bin/bash' });
  }
} catch (error) {
  console.error(`\n❌ Script execution failed with exit code ${error.status}`);
  process.exit(error.status || 1);
}
```

### Script: Initialize Local Supabase (scripts/supabase/init.sh)

**Purpose**: Set up complete local Supabase environment from scratch

**Source**:
```bash
#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo "🚀 Initializing local Supabase environment..."
cd "$PROJECT_ROOT"

# Check prerequisites
echo "🔍 Checking prerequisites..."
if ! command -v docker &> /dev/null; then
  echo "❌ Docker not found. Please install Docker Desktop: https://www.docker.com/products/docker-desktop"
  exit 1
fi

if ! docker info &> /dev/null; then
  echo "❌ Docker is not running. Please start Docker Desktop."
  exit 1
fi

if ! command -v supabase &> /dev/null; then
  echo "⚠️  Installing Supabase CLI..."
  npm install -g supabase || {
    echo "❌ Failed to install Supabase CLI"
    exit 1
  }
fi

# Initialize Supabase (if not already initialized)
if [ ! -f "$PROJECT_ROOT/supabase/.gitignore" ]; then
  echo "📝 Initializing Supabase configuration..."
  supabase init || true
fi

# Start services
echo "🐳 Starting Docker services (this may take a minute)..."
supabase start

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
sleep 5

# Apply migrations
echo "📦 Applying database migrations..."
supabase db push --local || {
  echo "❌ Failed to apply migrations"
  supabase stop
  exit 1
}

# Seed test data
if [ -f "supabase/seed.sql" ]; then
  echo "🌱 Seeding test data..."
  psql postgres://postgres:postgres@127.0.0.1:54322/postgres < supabase/seed.sql || {
    echo "⚠️  Seed data only - not critical"
  }
fi

# Display status
echo ""
echo "✅ Local Supabase initialized successfully!"
echo ""
supabase status

echo ""
echo "📖 Next steps:"
echo "  1. Start the development server: npm run dev"
echo "  2. Open browser: http://localhost:5173"
echo "  3. Login with test@example.com / test123456"
echo "  4. View database: http://localhost:54323"
echo ""
echo "To stop Supabase later: npm run db:stop"
```

## Application Configuration Updates

### Environment Detection (app/config/environment.ts)

**New file for centralized environment detection**:
```typescript
export type Environment = 'local' | 'staging' | 'production';

export function detectEnvironment(): Environment {
  const env = import.meta.env.VITE_ENVIRONMENT || 'local';
  
  // Validate
  if (!['local', 'staging', 'production'].includes(env)) {
    console.warn(`Unknown environment: ${env}, defaulting to local`);
    return 'local';
  }
  
  return env as Environment;
}

export function isProduction(): boolean {
  return detectEnvironment() === 'production';
}

export function isStaging(): boolean {
  return detectEnvironment() === 'staging';
}

export function isLocal(): boolean {
  return detectEnvironment() === 'local';
}

export function getSupabaseUrl(): string {
  const url = import.meta.env.VITE_SUPABASE_URL;
  if (!url) {
    throw new Error('VITE_SUPABASE_URL is not configured');
  }
  return url;
}

export function getSupabaseAnonKey(): string {
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!key) {
    throw new Error('VITE_SUPABASE_ANON_KEY is not configured');
  }
  return key;
}
```

### Supabase Configuration (app/config/supabase.ts - MODIFIED)

**Updates for environment handling**:
```typescript
import { createClient } from '@supabase/supabase-js'
import { detectEnvironment, getSupabaseUrl, getSupabaseAnonKey } from './environment'

const supabaseUrl = getSupabaseUrl()
const supabaseAnonKey = getSupabaseAnonKey()
const environment = detectEnvironment()

// Special configuration for local development
const authConfig = environment === 'local' ? {
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: true,
  flowType: 'pkce',
  // Local Docker URL for auth
  url: import.meta.env.VITE_SUPABASE_AUTH_URL || supabaseUrl
} : {
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: true,
  flowType: 'pkce'
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: authConfig
})

// Log environment in development
if (environment === 'local') {
  console.log('🔧 Connected to LOCAL Supabase at', supabaseUrl)
} else if (environment === 'staging') {
  console.log('🔄 Connected to STAGING Supabase')
}
```

## TypeScript Type Generation Integration

###Generated Types Location (app/types/supabase-generated.ts)

**Auto-generated by `npm run db:types`**:
```typescript
// This file is auto-generated by 'npm run db:types'
// DO NOT edit manually. It will be overwritten.

export type Database = {
  public: {
    Tables: {
      shows: {
        Row: {
          id: string
          title: string
          description: string | null
          created_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          created_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          created_at?: string
          updated_at?: string
          user_id?: string
        }
      }
      // ... other tables
    }
  }
}
```

## Migration File Examples

### Example Migration Format (supabase/migrations/)

**File naming**: `YYYYMMDDHHMMSS_description.sql`

**Example**: `20240101000000_initial_setup.sql`
```sql
-- Converted from sql/01_initial_setup.sql

CREATE TABLE IF NOT EXISTS shows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX idx_shows_user_id ON shows(user_id);
```

## CI/CD Integration

### GitHub Actions Environment Setup

**File**: `.github/workflows/test.yml` (MODIFIED)
```yaml
name: Tests with Local Supabase

on: [push, pull_request]

jobs:
  test-unit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Lint
        run: npm run lint

  test-integration:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install Supabase CLI
        run: npm install -g supabase
      
      - name: Start Supabase
        run: |
          supabase start --ignore-health-checks
          sleep 10  # Wait for services to be ready
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run integration tests
        run: npm run test:integration
        env:
          VITE_SUPABASE_URL: http://127.0.0.1:54321
          VITE_SUPABASE_ANON_KEY: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
          VITE_ENVIRONMENT: ci
      
      - name: Stop Supabase
        if: always()
        run: supabase stop
```

## Data Volumes & Persistence

### Local Database Storage

**Docker volume**: `supabase_db_<project>` created by Docker Compose

**Persistence characteristics**:
- Persists across `supabase stop` / `supabase start` cycles
- Survives Docker desktop restart (unless volume deleted)
- Backed by local filesystem (~500MB-2GB depending on data)
- Completely wiped by `npm run db:reset`

**Volume inspection**:
```bash
# List Docker volumes
docker volume ls | grep supabase

# Remove specific volume (BE CAREFUL - data loss!)
docker volume rm supabase_db_showrunner
```

## Deployment Strategy

### Environment-Specific Variables

**Development** → `.env.local` (gitignored, local Docker)
**Testing** → `.env.e2e` (gitignored, local Docker CI instance)
**Staging** → `.env.staging` (gitignored, cloud Supabase staging)
**Production** → `.env.production` (gitignored, cloud Supabase production)

**No code changes required** - only environment variables change between environments.
