# API Contracts: Local Supabase Development Environment

**Feature**: Local Supabase Development Environment  
**Purpose**: Define contracts for environment configuration and database scripts  
**Version**: 1.0  
**Last Updated**: 2026-02-22

## I. Environment Variable Contracts

### 1.1 Vite Build-Time Variables (VITE_*)

These are embedded into the built application at compile time and are **publicly visible** in client-side code. They are **NOT secrets**.

```typescript
// Type definitions
declare interface ImportMetaEnvironment {
  readonly VITE_SUPABASE_URL: string      // Supabase API endpoint
  readonly VITE_SUPABASE_ANON_KEY: string // Anonymous client key
  readonly VITE_ENVIRONMENT: 'local' | 'staging' | 'production'
  readonly VITE_SUPABASE_AUTH_URL?: string // Optional: separate auth server
}
```

#### VITE_SUPABASE_URL
- **Type**: URL string
- **Format**: `http://127.0.0.1:54321` (local) or `https://*.supabase.co` (cloud)
- **Required**: Yes
- **Security**: Non-secret (publicly visible)
- **Example**: `http://127.0.0.1:54321`
- **Validation**: Must be valid URL, must be accessible from client
- **Error if missing**: Runtime error on Supabase client initialization

#### VITE_SUPABASE_ANON_KEY
- **Type**: JWT token string
- **Length**: ~600 characters (base64 encoded)
- **Required**: Yes
- **Security**: Non-secret (publicly visible, designed for client-side use). Restricted by RLS policies.
- **Format**: JWT with `{ iss: "supabase-demo", role: "anon", exp: <unix-timestamp> }`
- **Used by**: Client-side authentication
- **Example (Local)**: 
  ```
  eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleXAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
  ```
- **Error if missing**: Runtime error on Supabase client initialization

#### VITE_ENVIRONMENT
- **Type**: Enum string
- **Valid values**: `'local' | 'staging' | 'production'`
- **Default**: `'local'`
- **Required**: No (defaults to 'local' if missing)
- **Used by**: Application configuration logic (logging verbosity, feature flags, etc.)
- **Example**: `local`

#### VITE_SUPABASE_AUTH_URL (Optional)
- **Type**: URL string
- **Format**: `http://127.0.0.1:9999`
- **Required**: No (only needed if using separate auth server)
- **Default**: Uses VITE_SUPABASE_URL if not provided
- **Used by**: GoTrue authentication in local Docker setup
- **Security**: Non-secret
- **Example**: `http://127.0.0.1:9999`

### 1.2 Runtime-Only Variables (Non-VITE_*)

These variables are **NOT embedded** in the build and are only available on the server or build process. They are used for development environment management.

```typescript
// Process environment variables (runtime only)
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      SUPABASE_ENV?: 'local' | 'staging' | 'production'
      SUPABASE_CLI_PATH?: string
      SHOW_SUPABASE_LOGS?: 'true' | 'false'
      DOCKER_HOST?: string
      NODE_ENV: 'development' | 'production' | 'test'
    }
  }
}
```

#### SUPABASE_ENV
- **Type**: Enum string
- **Valid values**: `'local' | 'staging' | 'production'`
- **Used in**: npm scripts, build process (not in application code)
- **Scope**: Node.js process only (not visible in browser)
- **Example**: `local`

#### SUPABASE_CLI_PATH
- **Type**: File path string (optional)
- **Default**: Auto-detected from PATH
- **Used by**: Database management scripts
- **Example**: `/usr/local/bin/supabase` or `C:\Program Files\supabase\supabase.exe`

#### SHOW_SUPABASE_LOGS
- **Type**: Boolean string (`'true'` or `'false'`)
- **Default**: `'false'`
- **Used by**: Database management scripts to control verbosity
- **Example**: `'true'`

#### DOCKER_HOST
- **Type**: Socket/URL string (optional, advanced)
- **Default**: `/var/run/docker.sock` (Unix) or `\\.\pipe\docker_engine` (Windows)
- **Used by**: Docker communication (rarely changed)
- **Example**: `unix:///var/run/docker.sock`

## II. Configuration File Contracts

### 2.1 Environment Files (.env.*)

**Location**: Repository root  
**Naming**: `.env.local`, `.env.staging`, `.env.production`  
**Git**: Gitignored (never committed)  
**Template**: `.env.example` (committed)

**Contract: Content Signature**
```
# Required variables (must be present)
VITE_SUPABASE_URL=<url>
VITE_SUPABASE_ANON_KEY=<key>
VITE_ENVIRONMENT=<'local'|'staging'|'production'>

# Optional variables
VITE_SUPABASE_AUTH_URL=<url>           # Only for local with separate auth
SHOW_SUPABASE_LOGS=true|false          # For debugging
```

**Validation Rules**:
1. VITE_SUPABASE_URL must be valid URL
2. VITE_SUPABASE_ANON_KEY must be valid JWT format
3. VITE_ENVIRONMENT must be one of enum values
4. Comments allowed (prefixed with #)
5. Empty lines allowed
6. No unquoted spaces in values

**Loading Order** (highest priority first):
1. `.env.local` (local development, gitignored)
2. `.env.staging` (staging, gitignored)
3. `.env.production` (production, gitignored)
4. `.env.example` (template only, never used at runtime)
5. Built-in defaults (if nothing above exists)

### 2.2 Supabase Configuration (supabase/config.toml)

**Location**: `supabase/config.toml`  
**Generated by**: `supabase init`  
**Git**: Committed (no secrets)  
**Format**: TOML

**Required Sections**:

#### [project]
```toml
name = "showrunner"
database_url = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
api_url = "http://127.0.0.1:54321"
```

**Contract**:
- `name`: Project identifier (string, lowercase, no spaces)
- `database_url`: PostgreSQL connection parameters
  - User: `postgres` (default for local/development)
  - Password: `postgres` (default for local/development, NEVER production)
  - Host: `127.0.0.1` (local) or cloud hostname
  - Port: `54322` (local Docker PostgreSQL)
  - Database: `postgres` (default)

#### [api]
```toml
port = 54321
schemas = ["public", "graphql_public"]
max_rows = 1000
```

**Contract**:
- `port`: REST API port (integer, 54321 for local)
- `schemas`: Included database schemas (list of strings, at least "public")
- `max_rows`: Maximum rows returned per query (integer)

#### [db]
```toml
port = 54322
major_version = 15
```

**Contract**:
- `port`: PostgreSQL port (integer, 54322 for local)
- `major_version`: PostgreSQL version (integer, 15+)

#### [auth]
```toml
enabled = true
site_url = "http://localhost:5173"
additional_redirect_urls = ["http://localhost:5173/**", "http://localhost:5173"]
jwt_expiry = 3600
```

**Contract**:
- `enabled`: Whether auth is enabled (boolean)
- `site_url`: Application URL for OAuth redirects
- `additional_redirect_urls`: List of allowed redirect URLs
- `jwt_expiry`: Session token lifetime (seconds)

## III. Database Script Contracts

### 3.1 Script Execution Interface (npm run db:*)

**Input Contract**: npm command with zero arguments  
**Output Contract**: CLI output on stdout/stderr  
**Exit Codes**:
- `0`: Success
- `1`: Failure (with error message on stderr)
- `2`: Missing prerequisites (with helpful error message)

**Environment Variables Used**:
- `NODE_ENV`: Process environment
- `SUPABASE_ENV`: Target environment
- `SHOW_SUPABASE_LOGS`: Logging verbosity

#### db:init
**Purpose**: One-time setup of local Supabase with database initialization

**Input**: None (npx db:init)  
**Output**:
```
✅ Local Supabase initialized successfully!
API URL: http://127.0.0.1:54321
DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Studio URL: http://localhost:54323
```

**Exit Codes**:
- `0`: Setup complete
- `1`: Failed (Docker not running, migrations failed, etc.)
- `2`: Docker not installed

**Side Effects**:
- Creates/updates `supabase/config.toml`
- Creates `supabase/migrations/` directory
- Starts Docker containers
- Applies all SQL migrations
- Populates seed data

**Idempotent**: Partially (can run multiple times, but migrations only apply once)

#### db:reset
**Purpose**: Wipe local database and re-seed

**Input**: None  
**Output**:
```
⚠️  Dropping all data...
✅ Database reset complete
🌱 Seeding test data...
✅ Re-seeding complete
```

**Exit Codes**:
- `0`: Success
- `1`: Failed
- `2`: Services not running

**Side Effects**:
- ⚠️ **DELETES ALL DATA** in local database
- Truncates all tables
- Re-applies seed.sql
- Preserves schema structure

**Idempotent**: Yes (safe to run multiple times)

#### db:seed
**Purpose**: Populate test data (without deleting existing data)

**Input**: None  
**Output**:
```
🌱 Seeding test data...
✅ Seed data populated: 5 shows, 3 performers, 12 instances
```

**Exit Codes**:
- `0`: Success
- `1`: Failed (some data failed to insert)
- `2`: Services not running

**Side Effects**:
- Inserts test data via `supabase/seed.sql`
- **Does NOT delete existing data** (additive)
- If data conflicts on unique constraints, fails gracefully

**Idempotent**: No (will fail if ran twice without reset due to unique key violations)

#### db:migrate
**Purpose**: Apply pending database migrations without reset

**Input**: None  
**Output**:
```
📦 Applying migrations...
  ✓ 20240101000001_initial_setup.sql
  ✓ 20240101000002_show_management.sql
✅ All migrations applied
```

**Exit Codes**:
- `0`: Success (migrations applied)
- `0`: Success (no pending migrations)
- `1`: Failed (invalid SQL, constraints violated)
- `2`: Services not running

**Side Effects**:
- Applies all `.sql` files in `supabase/migrations/` in order
- Creates new tables, columns, indexes, views, etc.
- Skips already-applied migrations

**Idempotent**: Yes (migrations are applied once, tracked in `_schema_migrations` table)

#### db:types
**Purpose**: Generate TypeScript types from database schema

**Input**: None  
**Output**:
```
📝 Generating TypeScript types...
✅ Types generated: app/types/supabase-generated.ts
  - 12 tables
  - 45 columns
  - 8 enums
```

**Exit Codes**:
- `0`: Success
- `1`: Failed (schema introspection error)
- `2`: Services not running

**Side Effects**:
- Creates/overwrites `app/types/supabase-generated.ts`
- File is auto-generated (regenerate after schema changes)

**Idempotent**: Yes (safe to run multiple times, regenerates file)

#### db:start
**Purpose**: Start local Supabase services (Docker containers)

**Input**: None  
**Output**:
```
🐳 Starting Supabase services...
✅ Services started
  API: http://127.0.0.1:54321
  Studio: http://localhost:54323
```

**Exit Codes**:
- `0`: Success
- `1`: Failed
- `2`: Docker not accessible

**Side Effects**:
- Starts Docker containers
- Exposes ports 54321-54324
- Restores previous database state (from volumes)

**Idempotent**: Yes (safe to run multiple times, starts if not running, no-op if already running)

#### db:stop
**Purpose**: Stop local Supabase services (Docker containers)

**Input**: None  
**Output**:
```
🛑 Stopping Supabase services...
✅ Services stopped
```

**Exit Codes**:
- `0`: Success
- `1`: Failed
- `2`: Already stopped

**Side Effects**:
- Stops Docker containers
- Releases ports 54321-54324
- Preserves database state in volumes

**Idempotent**: Yes (safe to run multiple times)

#### db:status
**Purpose**: Check current status of local Supabase services

**Input**: None  
**Output**:
```
🔍 Supabase services status:

RUNNING SERVICES:
  postgres    [✓] Port 54322
  rest-api    [✓] Port 54321
  studio      [✓] Port 54323
  inbucket    [✓] Port 54324

ENDPOINTS:
  API: http://127.0.0.1:54321
  Studio: http://localhost:54323
```

**Exit Codes**:
- `0`: At least one service running
- `1`: No services running
- `2`: Docker not accessible

**Side Effects**: None (read-only diagnostic command)

**Idempotent**: Yes (safe to run multiple times)

#### db:check
**Purpose**: Validate prerequisites (Docker, CLI tools, permissions)

**Input**: None  
**Output**:
```
✅ Prerequisites check:
  ✓ Docker installed: docker version 24.0.0
  ✓ Docker running: Yes
  ✓ Supabase CLI: installed (v1.56.0)
  ✓ Node.js: v18.17.0
  ✓ Available disk space: 15GB
  ✓ Available RAM: 8GB

✅ All prerequisites satisfied!
```

**Exit Codes**:
- `0`: All prerequisites met
- `1`: Missing or invalid prerequisites

**Side Effects**: None (read-only diagnostic command)

**Idempotent**: Yes (safe to run multiple times)

### 3.2 Platform-Specific Script Pair Contract

**Pattern**: Each platform-independent npm script has platform-specific implementations

**File Naming**:
```
scripts/supabase/
  ├── init.sh        # Unix/macOS/Linux
  ├── init.ps1       # Windows PowerShell
  ├── reset.sh
  ├── reset.ps1
  ├── seed.sh
  ├── seed.ps1
  └── ...
```

**Execution Flow**:
```
npm run db:init
  ↓
scripts/run-platform-script.js supabase/init
  ↓
Detect OS (os.platform())
  ↓
Windows? → powershell init.ps1 : bash init.sh
```

**Contract Between Platforms**:

**Same exit codes** (0, 1, 2)  
**Same output format** (emoji markers, consistent message format)  
**Same side effects** (same database/service changes)  
**Idempotent properties** (both implementations either idempotent or not)

### 3.3 Migration File Contract

**Location**: `supabase/migrations/`  
**Filename Pattern**: `YYYYMMDDHHMMSS_description.sql`

**Contract**:
```sql
-- Migration: Description of changes
-- Time: 2024-01-01 00:00:00 UTC
-- Applied by: supabase db push

-- actual SQL here
CREATE TABLE shows (...)
```

**Rules**:
- Filename must be sortable (timestamp prefix)
- Must be valid PostgreSQL SQL
- Must be idempotent (can run twice without errors)
  - Use `IF NOT EXISTS`, `IF EXISTS`
  - Or wrap in transactions
- No DDL in transactions (PostgreSQL limitation)
- Include comments explaining purpose

**Example Idempotent Migration**:
```sql
-- Add performer status field
CREATE TABLE IF NOT EXISTS performer_status (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

INSERT INTO performer_status (name) VALUES ('available'), ('unavailable'), ('on-break')
  ON CONFLICT (name) DO NOTHING;
```

## IV. Database Connection Contract

### 4.1 Supabase Client Initialization

**Implementation** (`app/config/supabase.ts`):

```typescript
import { createClient } from '@supabase/supabase-js'

const client = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce'
    }
  }
)
```

**Contract**:
- Must use exact variable names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Must enable `persistSession` for local storage
- Must use `pkce` flow for security
- Throws error if variables missing or invalid

### 4.2 Supabase Admin Client (Server-Side Only)

**Note**: Used in backend scripts, not in frontend code

**Contract**:
```typescript
import { createClient } from '@supabase/supabase-js'

const adminClient = createClient(
  SUPABASE_URL,              // From environment or supabase/config.toml
  SUPABASE_ADMIN_KEY,        // From .env (never committed)
  {
    auth: {
      autoRefreshToken: true,
      persistSession: false,
      detectSessionInUrl: false
    }
  }
)
```

**Authentication**:
- Uses `SUPABASE_ADMIN_KEY` (different from anon key)
- More permissions than anon key
- Bypasses some RLS policies (requires explicit policy)
- Used for admin operations (migrations, seed data, etc.)

## V. Type Generation Contract

### 5.1 Generated Types Output

**Location**: `app/types/supabase-generated.ts`  
**Generation**: `npm run db:types` (via Supabase CLI)  
**Format**: TypeScript type definitions

**Contract - File Header** (must be present):
```typescript
// This file is auto-generated by 'npm run db:types'
// DO NOT edit manually. It will be overwritten.
```

**Contract - Export Types**:
```typescript
export type Database = {
  public: {
    Tables: {
      [tableName: string]: {
        Row: { ... }      // SELECT return type
        Insert: { ... }   // INSERT values type
        Update: { ... }   // UPDATE values type
      }
    }
  }
}
```

**Contract - Column Nullability**:
- `NOT NULL` columns → required property
- `NULLABLE` columns → `type | null`
- With `DEFAULT` → optional property (doesn't need to be provided on insert)

**Example**:
```typescript
shows: {
  Row: {
    id: string              // NOT NULL, uuid
    title: string           // NOT NULL, text
    description: string | null  // NULLABLE
    created_at: string      // NOT NULL, timestamp
    user_id: string         // NOT NULL, uuid FK
  }
  Insert: {
    id?: string                     // has default
    title: string                   // required
    description?: string | null     // optional, nullable
    created_at?: string             // has default
    user_id: string                 // required
  }
  Update: {
    id?: string
    title?: string
    description?: string | null
    created_at?: string
    user_id?: string
  }
}
```

## VI. Error Handling Contract

### 6.1 Standard Error Messages

All scripts follow this error format:

```
❌ ERROR: <category>
   Details: <specific error>
   Solution: <corrective action>
```

**Categories**:
- `DOCKER_NOT_INSTALLED`: Docker not found in PATH
- `DOCKER_NOT_RUNNING`: Docker daemon not accessible
- `PORT_IN_USE`: Port already in use by another process
- `MIGRATION_FAILED`: SQL error in migration
- `SUPABASE_CLI_NOT_FOUND`: CLI tool not installed
- `DATABASE_CONNECTION_FAILED`: Cannot connect to database
- `INSUFFICIENT_DISK_SPACE`: <500MB available
- `INSUFFICIENT_MEMORY`: <2GB available to Docker

### 6.2 Warning Messages

Non-critical issues that should not halt execution:

```
⚠️  WARNING: <condition>
    Will retry on next run.
```

**Example**:
```
⚠️  WARNING: Failed to seed test data (some inserts conflicts)
    Existing data may cause duplicates. Run 'npm run db:reset' if needed.
```

## VII. Success Criteria for Implementation

All API contracts must be satisfied for feature completion:

- [ ] All environment variables documented and validated
- [ ] All npm scripts implement specified contract (exit codes, output format)
- [ ] All scripts work cross-platform (Windows, macOS, Linux)
- [ ] All error messages follow standard format
- [ ] TypeScript types accurately reflect database schema
- [ ] All migrations are idempotent and version-tracked
- [ ] Documentation matches implementation
- [ ] Tests validate all contracts

---

**Implementation Ready**: These contracts define the complete interface for the local Supabase development environment feature. Follow these precisely during implementation to ensure consistency and user experience.
