# Research: Local Supabase Development Environment

**Feature**: Local Supabase Development Environment  
**Phase**: 0 (Research & Analysis)  
**Date**: 2026-02-22

## Technical Analysis

### Architecture Decision: Supabase CLI + Docker Compose

**Decision**: Use official Supabase CLI with Docker Compose for local development infrastructure.

**Rationale**:
- Official CLI ensures compatibility with production Supabase features
- Docker Compose provides consistent environment across all developer machines
- Built-in migration management and type generation
- Supabase Studio UI included for database browsing
- Active maintenance and community support
- Zero-cost local development

**Alternatives Considered**:
- **Manual Docker Compose**: Requires maintaining custom configuration, no migration tooling
- **Direct PostgreSQL + PostgREST**: Missing Supabase-specific features (Auth, Storage, Realtime)
- **dockerized**: Third-party solution, less maintained, feature parity concerns
- **Local PostgreSQL only**: Missing Auth server, API gateway, Realtime capabilities

### Supabase CLI Capabilities

**Core Services Provided**:
```
PostgreSQL 15         Port 54322  Database
PostgREST API         Port 54321  RESTful API
GoTrue Auth           Port 9999   Authentication
Realtime              Port 54323  WebSocket subscriptions
Storage               Port 54324  File storage
Studio UI             Port 54323  Database management UI
Inbucket SMTP         Port 54325  Email testing
```

**Key Commands**:
- `supabase init` - Initialize project configuration
- `supabase start` - Start all services via Docker
- `supabase stop` - Stop all services
- `supabase status` - Check service health and connection details
- `supabase db reset` - Drop and recreate database with migrations
- `supabase db diff` - Generate migration from schema changes
- `supabase db push` - Apply pending migrations
- `supabase gen types typescript` - Generate TypeScript types from schema

### Cross-Platform Strategy

**Challenge**: npm scripts must work on Windows (PowerShell), macOS (bash), and Linux (bash)

**Solution**: Dual script implementation with platform detection

**Implementation**:
```json
{
  "scripts": {
    "db:init": "node scripts/run-script.js supabase/init",
    "db:reset": "node scripts/run-script.js supabase/reset",
    "db:seed": "node scripts/run-script.js supabase/seed",
    "db:migrate": "node scripts/run-script.js supabase/migrate",
    "db:types": "node scripts/run-script.js supabase/types",
    "db:start": "supabase start",
    "db:stop": "supabase stop",
    "db:status": "supabase status"
  }
}
```

**Platform Detection Script** (`scripts/run-script.js`):
```javascript
const { execSync } = require('child_process');
const path = require('path');
const os = require('os');

const scriptName = process.argv[2];
const platform = os.platform();
const isWindows = platform === 'win32';

const scriptPath = isWindows 
  ? path.join('scripts', `${scriptName}.ps1`)
  : path.join('scripts', `${scriptName}.sh`);

const command = isWindows 
  ? `powershell -ExecutionPolicy Bypass -File ${scriptPath}`
  : `bash ${scriptPath}`;

try {
  execSync(command, { stdio: 'inherit' });
} catch (error) {
  process.exit(error.status || 1);
}
```

### Environment Configuration Architecture

**Configuration Hierarchy**:
1. `.env.local` - Local development (default, gitignored)
2. `.env.staging` - Staging environment (gitignored)
3. `.env.production` - Production environment (gitignored, never committed)
4. `.env.e2e` - E2E testing (gitignored)
5. `.env.example` - Template showing required variables (committed)

**Environment Switching**:
```bash
# Option 1: Environment variable
SUPABASE_ENV=staging npm run dev

# Option 2: Copy environment file
cp .env.staging .env.local
npm run dev

# Option 3: NPM script with dotenv
npm run dev:staging  # Uses .env.staging
npm run dev:local    # Uses .env.local
```

**Configuration Structure**:
```env
# Supabase Connection
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=[local-anon-key]

# Optional: Separate Auth URL for local Docker setup
VITE_SUPABASE_AUTH_URL=http://127.0.0.1:9999

# Environment Identifier (for logging/debugging)
VITE_ENVIRONMENT=local
```

### Migration Management Strategy

**Current State**: SQL files in `/sql` directory (01, 02, 03...)

**Migration to Supabase CLI**:
```
sql/                          → supabase/migrations/
├── 01_initial_setup.sql     → 20240101000000_initial_setup.sql
├── 02_show_management.sql   → 20240102000000_show_management.sql
├── 03_role_system.sql       → 20240103000000_role_system.sql
...
```

**Timestamp Format**: `YYYYMMDDHHMMSS_description.sql`

**Migration Workflow**:
1. Developer makes schema changes in Supabase Studio
2. Run `supabase db diff --file new_feature` to generate migration
3. Review generated SQL file
4. Commit migration file to version control
5. Other developers get migration via `git pull`
6. Run `supabase db reset` to apply migrations

**Migration Script** (`scripts/migrate-sql-files.sh`):
```bash
#!/bin/bash
# One-time migration script to convert sql/ files to supabase/migrations/

COUNTER=1
for file in sql/*.sql; do
  filename=$(basename "$file")
  timestamp="202601$(printf "%02d" $COUNTER)000000"
  cp "$file" "supabase/migrations/${timestamp}_${filename}"
  COUNTER=$((COUNTER + 1))
done

echo "Migrated $(($COUNTER - 1)) files to supabase/migrations/"
```

### Authentication Compatibility

**Challenge**: Authentication must work identically on local and production

**Solution**: Supabase CLI provides complete Auth server locally

**Implementation Details**:
- Local Auth server (GoTrue) runs on port 9999
- Same Auth API as production Supabase
- JWT tokens signed with local keys (different from production)
- Email verification disabled in local mode (or use Inbucket for testing)
- Password reset flows work via Inbucket email capture

**Configuration** (`supabase/config.toml`):
```toml
[auth]
site_url = "http://localhost:5173"
additional_redirect_urls = ["http://localhost:5173/**"]
jwt_expiry = 3600
enable_signup = true

[auth.email]
enable_signup = true
enable_confirmations = false  # Skip email confirmation in local dev
```

**Test User Seeding**:
```sql
-- supabase/seed.sql
-- Create test users with known credentials

-- Test user (test@example.com / test123456)
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at)
VALUES (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'test@example.com',
  crypt('test123456', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW()
);

-- Admin user (admin@example.com / admin123456)
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at)
VALUES (
  'b1ffcd88-8b1a-3de7-aa5c-5aa8ac270a22',
  'admin@example.com',
  crypt('admin123456', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW()
);

-- Assign admin role
INSERT INTO user_roles (user_id, role, assigned_by, is_active)
VALUES (
  'b1ffcd88-8b1a-3de7-aa5c-5aa8ac270a22',
  'admin',
  'b1ffcd88-8b1a-3de7-aa5c-5aa8ac270a22',
  true
);
```

### Docker Requirements & Validation

**Minimum Requirements**:
- Docker Desktop 4.0+ (or Docker Engine 20.10+)
- Docker Compose v2.0+
- 4GB RAM allocated to Docker
- 10GB free disk space

**Validation Script** (`scripts/check-prerequisites.sh`):
```bash
#!/bin/bash

echo "🔍 Checking prerequisites for local Supabase..."

# Check Docker
if ! command -v docker &> /dev/null; then
  echo "❌ Docker not found. Please install Docker Desktop:"
  echo "   Windows/Mac: https://www.docker.com/products/docker-desktop"
  echo "   Linux: https://docs.docker.com/engine/install/"
  exit 1
fi

# Check Docker is running
if ! docker info &> /dev/null; then
  echo "❌ Docker is installed but not running. Please start Docker Desktop."
  exit 1
fi

# Check Docker Compose
if ! docker compose version &> /dev/null; then
  echo "❌ Docker Compose v2 not found. Please update Docker Desktop."
  exit 1
fi

# Check Supabase CLI
if ! command -v supabase &> /dev/null; then
  echo "⚠️  Supabase CLI not found. Installing via npm..."
  npm install -g supabase
fi

# Check port availability
for port in 54321 54322 54323 54324 54325 9999; do
  if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️  Port $port is already in use. Supabase may fail to start."
    echo "   Stop the conflicting service or modify supabase/config.toml"
  fi
done

echo "✅ All prerequisites met!"
```

### TypeScript Type Generation

**Challenge**: Keep TypeScript types synchronized with database schema

**Solution**: Auto-generate types from Supabase schema

**Implementation**:
```bash
# scripts/supabase/types.sh
#!/bin/bash

echo "🔧 Generating TypeScript types from database schema..."

supabase gen types typescript --local > app/types/supabase-generated.ts

if [ $? -eq 0 ]; then
  echo "✅ Types generated successfully at app/types/supabase-generated.ts"
else
  echo "❌ Type generation failed. Ensure Supabase is running (npm run db:start)"
  exit 1
fi
```

**Usage in Application**:
```typescript
// app/types/supabase-generated.ts (auto-generated)
export type Database = {
  public: {
    Tables: {
      shows: {
        Row: {
          id: string;
          title: string;
          created_at: string;
          // ...
        };
        Insert: {
          id?: string;
          title: string;
          // ...
        };
        Update: {
          id?: string;
          title?: string;
          // ...
        };
      };
      // ... other tables
    };
  };
};

// app/config/supabase.ts
import { createClient } from '@supabase/supabase-js';
import type { Database } from '~/types/supabase-generated';

export const supabase = createClient<Database>(
  supabaseUrl,
  supabaseAnonKey
);
```

### CI/CD Integration Strategy

**GitHub Actions Example**:
```yaml
name: CI

on: [push, pull_request]

jobs:
  test:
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
        run: supabase start
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
        env:
          VITE_SUPABASE_URL: http://127.0.0.1:54321
          VITE_SUPABASE_ANON_KEY: ${{ secrets.LOCAL_SUPABASE_ANON_KEY }}
      
      - name: Stop Supabase
        run: supabase stop
```

### Cost & Performance Analysis

**Development Cost Savings**:
- **Database API Calls**: Eliminates ~1000 calls/day/developer to production
- **Bandwidth**: Saves ~100MB/day/developer from production database connections
- **Row Reads**: Prevents development queries from counting against free tier limits

**One-Time Setup Costs**:
- Docker image download: ~2GB (one-time per machine)
- Disk space for local database: ~500MB-2GB depending on seed data

**Runtime Performance**:
- Local database queries: <10ms (vs ~50-200ms to cloud)
- Authentication: <20ms (vs ~100-300ms to cloud)
- Overall development workflow: 3-5x faster with local database

**Bundle Size Impact**: Zero - all tooling is development dependencies only

### Security Considerations

**Credential Management**:
- All environment files (`.env.local`, `.env.staging`, `.env.production`) are gitignored
- `.env.example` shows structure without actual secrets
- Local Supabase uses different JWT signing keys than production (secrets never leak)
- Test user credentials are documented (not a security risk since local-only)

**Pre-commit Hook** (`.git/hooks/pre-commit`):
```bash
#!/bin/bash
# Prevent committing environment files with secrets

forbidden_files=(
  ".env.local"
  ".env.staging"
  ".env.production"
)

for file in "${forbidden_files[@]}"; do
  if git diff --cached --name-only | grep -q "^$file$"; then
    echo "❌ ERROR: Attempting to commit $file"
    echo "This file contains secrets and should never be committed."
    exit 1
  fi
done
```

## Research Findings

### Key Insights

1. **Supabase CLI is Production-Ready**: Official CLI provides all necessary features for local development with excellent documentation and active maintenance.

2. **Cross-Platform Compatibility Requires Dual Scripts**: Windows PowerShell and Unix bash are different enough to require separate implementations, but npm can abstract this with a simple platform-detection script.

3. **Authentication Just Works**: Local Auth server (GoTrue) provides complete parity with production authentication, including JWT tokens, password hashing, and session management.

4. **Migration Management is Built-In**: Supabase CLI handles migration tracking, application, and rollback automatically. Converting from numbered SQL files to timestamped migrations is straightforward.

5. **Type Safety for Free**: Auto-generating TypeScript types from the database schema ensures compile-time safety and excellent developer experience with autocomplete.

6. **Docker is Universal**: Docker Desktop works consistently across Windows, macOS, and Linux. Docker Compose v2 is included by default in recent versions.

### Recommended Approach

**Phase 1**: Core initialization and reset scripts (P1)
- Cross-platform scripts for `db:init` and `db:reset`
- Docker and Supabase CLI validation
- Basic environment configuration

**Phase 2**: Environment switching and seed data (P2)
- Environment-based configuration loading
- Seed script for test data
- Migration management tooling

**Phase 3**: Advanced tooling (P3)
- TypeScript type generation
- CI/CD integration examples
- Supabase Studio workflows documentation

**Phase 4**: Documentation and polish (P3)
- Comprehensive setup guide
- Troubleshooting documentation
- Video walkthrough (optional)

### Open Questions Resolved

- **Q**: Should we support running multiple local Supabase instances simultaneously?
  - **A**: No, not in initial implementation. Developers can use different ports via `supabase/config.toml` if needed, but it adds complexity without clear benefit.

- **Q**: What's the minimum Docker version we should support?
  - **A**: Docker Desktop 4.0+ (released 2021) provides Docker Compose v2 and good Apple Silicon support.

- **Q**: How should we handle Row Level Security (RLS) policies during local development vs production?
  - **A**: RLS policies are part of migrations and apply equally in all environments. No special handling needed.
