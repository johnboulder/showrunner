# Implementation Tasks: Local Supabase Development Environment

**Feature**: Local Supabase Development Environment  
**Generated from**: plan.md and research.md  
**Framework**: GitHub Spec Kit - Task Breakdown Phase  
**Date**: 2026-02-22  
**Version**: 1.0

---

## Overview

This document breaks down the implementation plan into 24 specific, actionable tasks organized by phase and priority. Each task includes:
- Clear acceptance criteria
- Test requirements (unit, integration, E2E)
- Estimated complexity (1-5 points, where 5 is most complex)
- Dependencies on other tasks
- Success metrics

**Target Effort**: ~80-120 hours total
- Phase 1 (P1): ~30-40 hours (core infrastructure)
- Phase 2 (P2): ~30-40 hours (environment management)
- Phase 3 (P3): ~20-40 hours (advanced features + polish)

---

## Phase 1: Core Scripts & Infrastructure (P1 - HIGH PRIORITY)

These tasks establish the foundational scripts and tooling. Start here.

### TASK 1.1: Create Platform Detection Script (run-platform-script.js)

**Objective**: Build the cross-platform script router that abstracts platform differences

**Description**:
- Create `scripts/run-platform-script.js`
- Detect OS platform (windows vs unix)
- Route execution to appropriate shell (.ps1 vs .sh)
- Handle script arguments and environment variables
- Implement proper error handling with readable messages

**Success Criteria**:
- ✅ Node.js script created at `scripts/run-platform-script.js`
- ✅ Detects Windows/macOS/Linux correctly
- ✅ Routes to correct script file (PowerShell/.sh)
- ✅ Passes through exit codes properly
- ✅ Error messages are helpful (not cryptic)
- ✅ Works with multiple arguments

**Dependencies**: None

**Complexity**: 2 points

**Tests Required**:
```typescript
// Unit Tests: scripts/__tests__/run-platform-script.test.ts
- Test Windows detection and PowerShell routing
- Test Unix detection and bash routing
- Test exit code propagation
- Test error handling when script not found
- Test argument passing
```

**Test Command**:
```bash
npm test -- run-platform-script.test.ts
```

**Acceptance Checklist**:
- [ ] Script created and runnable via `node scripts/run-platform-script.js supabase/check-prerequisites`
- [ ] Tests pass on Windows (via PowerShell) and Unix (via bash)
- [ ] Exit code 0 on success, 1 on failure, 2 on missing script
- [ ] Error messages are actionable

---

### TASK 1.2: Implement Prerequisites Check Script (db:check)

**Objective**: Validate that Docker, Node.js, and other prerequisites are available

**Description**:
- Create `scripts/supabase/check-prerequisites.sh` (Unix)
- Create `scripts/supabase/check-prerequisites.ps1` (PowerShell)
- Check Docker installation and running state
- Check Node.js version (18+)
- Check disk space available (>500MB)
- Check memory available (>2GB for Docker)
- Check optional: Supabase CLI installation
- Display status with emoji indicators (✓/✗)

**Success Criteria**:
- ✅ Both bash and PowerShell versions created
- ✅ All checks implemented
- ✅ Cross-platform output identical (same checks, same format)
- ✅ Exit code 0 if all checks pass, 1 if any critical check fails
- ✅ Helpful error messages with solutions

**Dependencies**:
- Requires TASK 1.1 (platform script router)

**Complexity**: 2 points

**Tests Required**:
```typescript
// Integration Tests: e2e/db-check.spec.ts
- Test with Docker running
- Test with Docker stopped (should warn)
- Test with minimum Node version
- Test with insufficient disk space
- Test output format consistency
```

**Test Command**:
```bash
npm run db:check
npm test -- db-check.spec.ts
```

**Acceptance Checklist**:
- [ ] `npm run db:check` completes successfully
- [ ] Outputs status for Docker, Node.js, disk, memory
- [ ] Shows ✓ for available, ✗ for missing prerequisites
- [ ] Provides download links for missing tools
- [ ] Works on Windows, macOS, Linux

---

### TASK 1.3: Implement Database Start Script (db:start)

**Objective**: Start local Supabase Docker services

**Description**:
- Create `scripts/supabase/start.sh` (Unix)
- Create `scripts/supabase/start.ps1` (PowerShell)
- Check prerequisites before starting (call check-prerequisites)
- Call `supabase start` command
- Display service URLs (API, Studio, etc.)
- Wait for services to be ready (health checks)
- Handle already-running case gracefully

**Success Criteria**:
- ✅ Both scripts created and working
- ✅ Prerequisites validated before attempting start
- ✅ Docker containers start successfully
- ✅ Waits for services to be healthy (~30 seconds)
- ✅ Displays service URLs in readable format
- ✅ Idempotent (can run multiple times safely)

**Dependencies**:
- Requires TASK 1.2 (prerequisites check)
- Requires TASK 1.1 (platform router)

**Complexity**: 2 points

**Tests Required**:
```typescript
// Integration Tests: e2e/db-start.spec.ts
- Test starting fresh environment
- Test starting when already running (idempotent)
- Test service availability after start
- Test API endpoint is responding
- Test database port is listening
```

**Test Command**:
```bash
npm run db:stop  # ensure clean state
npm run db:start
npm test -- db-start.spec.ts
```

**Acceptance Checklist**:
- [ ] Services start and become healthy
- [ ] Output shows API URL and Studio URL
- [ ] Can repeat `npm run db:start` without error
- [ ] Can connect to database immediately after

---

### TASK 1.4: Implement Database Stop Script (db:stop)

**Objective**: Stop local Supabase Docker services

**Description**:
- Create `scripts/supabase/stop.sh` (Unix)
- Create `scripts/supabase/stop.ps1` (PowerShell)
- Call `supabase stop` command
- Display confirmation that services stopped
- Handle already-stopped case gracefully
- Preserve database state in volumes (don't delete data)

**Success Criteria**:
- ✅ Both scripts created
- ✅ Docker containers stop cleanly
- ✅ Ports 54321-54324 are released
- ✅ Database volumes preserved (no data loss)
- ✅ Idempotent (safe to run multiple times)

**Dependencies**:
- Requires TASK 1.1 (platform router)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Integration Tests: e2e/db-stop.spec.ts
- Test stopping running services
- Test ports are released after stop
- Test stopping when already stopped (idempotent)
- Test database state preserved (data still there on next start)
```

**Test Command**:
```bash
npm run db:start
npm run db:stop
npm test -- db-stop.spec.ts
```

**Acceptance Checklist**:
- [ ] Services stop without errors
- [ ] Ports no longer in use
- [ ] Can run multiple times without error
- [ ] Data persists (verified by db:start → query)

---

### TASK 1.5: Implement Database Status Script (db:status)

**Objective**: Display current status of Supabase services

**Description**:
- Create `scripts/supabase/status.sh` (Unix)
- Create `scripts/supabase/status.ps1` (PowerShell)
- Show running services (postgres, rest-api, studio, inbucket)
- Display port for each service
- Show service health status
- Display API endpoints
- Non-destructive read-only command

**Success Criteria**:
- ✅ Both scripts created
- ✅ Shows all 4 service statuses
- ✅ Displays correct ports and endpoints
- ✅ Works when services running or stopped
- ✅ No side effects (read-only)

**Dependencies**:
- Requires TASK 1.1 (platform router)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Integration Tests: e2e/db-status.spec.ts
- Test status output when services running
- Test status output when services stopped
- Test output format is consistent
- Test it's a read-only operation (no changes)
```

**Test Command**:
```bash
npm run db:status
npm test -- db-status.spec.ts
```

**Acceptance Checklist**:
- [ ] Shows postgres, rest-api, studio, inbucket status
- [ ] Displays correct port numbers
- [ ] Works whether services are running or stopped
- [ ] Output is machine-parseable (structured format)

---

### TASK 1.6: Create Supabase Configuration (supabase/config.toml)

**Objective**: Set up base Supabase configuration file

**Description**:
- Generate or create `supabase/config.toml`
- Configure all required sections: [project], [api], [db], [auth], [storage], [dashboard]
- Set correct local ports (54321-54324)
- Configure authentication URLs
- Set max rows, expiry times
- Make config suitable for local development

**Success Criteria**:
- ✅ `supabase/config.toml` created with all sections
- ✅ All ports configured correctly
- ✅ Authentication configured for local development
- ✅ Database settings correct (PostgreSQL 15+)
- ✅ Config is valid TOML syntax

**Dependencies**: None (but should be before TASK 1.7)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Unit Tests: scripts/__tests__/config-validation.test.ts
- Test TOML syntax validity
- Test all required sections present
- Test ports are integers (54321-54324)
- Test authentication URLs configured
```

**Test Command**:
```bash
npm test -- config-validation.test.ts
```

**Acceptance Checklist**:
- [ ] File exists at `supabase/config.toml`
- [ ] Valid TOML syntax (can be parsed)
- [ ] All sections present: project, api, db, auth, storage, dashboard
- [ ] Correct port numbers configured

---

### TASK 1.7: Implement Database Init Script (db:init)

**Objective**: One-time complete setup of local Supabase environment

**Description**:
- Create `scripts/supabase/init.sh` (Unix)
- Create `scripts/supabase/init.ps1` (PowerShell)
- Check prerequisites (TASK 1.2)
- Ensure Supabase CLI installed
- Initialize Supabase (if not already done)
- Start Docker services
- Wait for database readiness
- Apply all migrations
- Seed test data
- Display success message with endpoints

**Success Criteria**:
- ✅ Both scripts created and working
- ✅ Complete start-to-finish setup in <3 minutes
- ✅ All migrations applied
- ✅ Test data seeded
- ✅ Services verified healthy
- ✅ Idempotent (safe to run multiple times)

**Dependencies**:
- Requires TASK 1.2 (prerequisites check)
- Requires TASK 1.3 (database start)
- Requires TASK 1.6 (config file)
- Requires TASK 1.8 (migrations)
- Requires TASK 1.9 (seeding)

**Complexity**: 3 points

**Tests Required**:
```typescript
// Integration Tests: e2e/db-init.spec.ts
- Test init on fresh environment (complete flow)
- Test init when already initialized (idempotent)
- Test all migrations applied
- Test seed data present
- Test can connect after init
- Test API responding after init
- Test services healthy
```

**Test Command**:
```bash
npm run db:init
npm test -- db-init.spec.ts
```

**Acceptance Checklist**:
- [ ] Init completes without errors
- [ ] Can run multiple times safely
- [ ] Services are running after init
- [ ] Test user (test@example.com) can login
- [ ] Sample data visible in database

---

### TASK 1.8: Create Database Migrations Directory & Structure

**Objective**: Set up migration files structure and convert existing SQL

**Description**:
- Create `supabase/migrations/` directory
- Convert numbered SQL files from `sql/` to timestamped migrations
- Rename: `01_initial_setup.sql` → `20240101000001_initial_setup.sql`
- Ensure all migrations are idempotent (use IF NOT EXISTS, IF EXISTS)
- Add comments documenting purpose
- Test migration order and dependencies

**Success Criteria**:
- ✅ `supabase/migrations/` directory created
- ✅ All SQL files converted to timestamped format
- ✅ All migrations are idempotent
- ✅ Migrations apply in correct order
- ✅ No data loss during migration

**Dependencies**: None (independent)

**Complexity**: 2 points

**Tests Required**:
```typescript
// Unit Tests: scripts/__tests__/migrations.test.ts
- Test migration file naming pattern
- Test migrations are idempotent (run twice = same result)
- Test migration order by timestamp
- Test all migrations have comments
- Test SQL syntax validity

// Integration Tests: e2e/migrations.spec.ts
- Test all migrations apply successfully
- Test schema is correct after migrations
- Test data integrity preserved
```

**Test Command**:
```bash
npm test -- migrations.test.ts
npm test -- migrations.spec.ts
```

**Acceptance Checklist**:
- [ ] All migration files in `supabase/migrations/`
- [ ] Filenames follow pattern: `YYYYMMDDHHMMSS_*.sql`
- [ ] Can run `supabase db push --local` successfully
- [ ] Schema matches expectations

---

### TASK 1.9: Implement Database Seeding Script & Data (db:seed)

**Objective**: Populate test data into local database

**Description**:
- Create `supabase/seed.sql` with test data
- Include sample shows, performers, instances, users
- Create `scripts/supabase/seed.sh` (Unix)
- Create `scripts/supabase/seed.ps1` (PowerShell)
- Apply seed.sql to database
- Handle conflicts gracefully
- Provide feedback on what was seeded

**Success Criteria**:
- ✅ Both scripts created
- ✅ Test data created (5+ shows, 3+ performers, 12+ instances)
- ✅ Can run multiple times (with graceful conflict handling)
- ✅ Data is valid for testing
- ✅ No orphaned records (referential integrity)

**Dependencies**:
- Requires TASK 1.3 (database started)

**Complexity**: 2 points

**Tests Required**:
```typescript
// Integration Tests: e2e/db-seed.spec.ts
- Test seed data created successfully
- Test seed creates correct number of records
- Test referential integrity (no orphans)
- Test can query seeded data
- Test test user (test@example.com) exists
```

**Test Command**:
```bash
npm run db:seed
npm test -- db-seed.spec.ts
```

**Acceptance Checklist**:
- [ ] Sample shows exist in database
- [ ] Sample performers exist
- [ ] Sample instances exist
- [ ] Test user test@example.com with password test123456 exists
- [ ] Data is properly related (no orphaned records)

---

### TASK 1.10: Implement Database Reset Script (db:reset)

**Objective**: Completely wipe and reinitialize local database

**Description**:
- Create `scripts/supabase/reset.sh` (Unix)
- Create `scripts/supabase/reset.ps1` (PowerShell)
- Drop all tables (destructive)
- Re-apply all migrations
- Re-seed test data
- Verify data integrity
- Display confirmation

**Success Criteria**:
- ✅ Both scripts created
- ✅ All data deleted safely
- ✅ Schema rebuilt correctly
- ✅ Test data re-seeded
- ✅ No orphaned data
- ✅ Clear warning about data deletion

**Dependencies**:
- Requires TASK 1.8 (migrations)
- Requires TASK 1.9 (seeding)

**Complexity**: 2 points

**Tests Required**:
```typescript
// Integration Tests: e2e/db-reset.spec.ts
- Test reset deletes all data
- Test reset reapplies all migrations
- Test reset re-seeds data
- Test reset is complete (no orphans)
- Test can use database after reset
```

**Test Command**:
```bash
npm run db:reset
npm test -- db-reset.spec.ts
```

**Acceptance Checklist**:
- [ ] Database completely wiped
- [ ] All migrations reapplied
- [ ] Test data re-seeded
- [ ] Can login and perform operations
- [ ] No orphaned records

---

## Phase 2: Environment Management & Configuration (P2 - HIGH PRIORITY)

These tasks handle environment switching and configuration management.

### TASK 2.1: Create Environment Configuration System

**Objective**: Implement centralized environment detection and validation

**Description**:
- Create `app/config/environment.ts`
- Export functions: `detectEnvironment()`, `isLocal()`, `isStaging()`, `isProduction()`
- Validate `VITE_ENVIRONMENT` variable
- Create helper functions: `getSupabaseUrl()`, `getSupabaseAnonKey()`
- Handle missing config gracefully with helpful errors
- Load environment from build-time variables

**Success Criteria**:
- ✅ Type-safe environment detection
- ✅ Functions exported for use throughout app
- ✅ Validation happens at startup
- ✅ Error messages are helpful
- ✅ Correct typing (TypeScript strict mode)

**Dependencies**: None (independent utility)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Unit Tests: app/config/__tests__/environment.test.ts
- Test detectEnvironment returns correct value
- Test isLocal() works
- Test isStaging() works
- Test isProduction() works
- Test getSupabaseUrl() returns correct URL
- Test getSupabaseAnonKey() returns correct key
- Test error handling when variables missing
- Test validation of enum values
```

**Test Command**:
```bash
npm test -- environment.test.ts
```

**Acceptance Checklist**:
- [ ] All functions exported and typable
- [ ] Correct environment returned based on VITE_ENVIRONMENT
- [ ] TypeScript strict mode passes
- [ ] Error messages are helpful

---

### TASK 2.2: Update Supabase Client Configuration

**Objective**: Modify Supabase client to use new environment system

**Description**:
- Modify `app/config/supabase.ts` to use environment config
- Add special auth configuration for local development
- Use new `getSupabaseUrl()` and `getSupabaseAnonKey()` functions
- Add logging for local vs production
- Handle optional auth URL for local Docker
- Maintain backward compatibility

**Success Criteria**:
- ✅ Client uses new environment system
- ✅ Works with local/staging/production URLs
- ✅ Auth configuration appropriate for each environment
- ✅ Logging shows current environment in dev mode
- ✅ No breaking changes to existing code

**Dependencies**:
- Requires TASK 2.1 (environment config)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Unit Tests: app/config/__tests__/supabase.test.ts
- Test client initializes with local URL
- Test client initializes with production URL
- Test auth config is correct for each environment
- Test VITE_SUPABASE_AUTH_URL is used if provided
- Test graceful error on missing credentials
```

**Test Command**:
```bash
npm test -- supabase.test.ts
```

**Acceptance Checklist**:
- [ ] Client connects to local Supabase correctly
- [ ] Client connects to staging/production URLs
- [ ] All tests passing
- [ ] No errors in dev console

---

### TASK 2.3: Create Environment Template Files

**Objective**: Create and document .env files for each environment

**Description**:
- Create `.env.local` template (development with local Docker)
- Create `.env.staging` template (staging Supabase instance)
- Create `.env.production` template (production Supabase instance)
- Create `.env.example` (committed, serves as template)
- Add to `.gitignore` to prevent accidental commits
- Document each environment in README/CLAUDE.md

**Success Criteria**:
- ✅ All three .env.* files created with correct values
- ✅ `.env.example` is comprehensive template
- ✅ Files added to `.gitignore`
- ✅ Correct URLs and keys in each
- ✅ Documentation explains each environment

**Dependencies**: None (independent)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Unit Tests: scripts/__tests__/env-validation.test.ts
- Test .env.local values are valid
- Test .env.staging values are valid
- Test .env.example is a valid template
- Test all required variables present
- Test URLs are valid

// Integration Tests: e2e/environment.spec.ts
- Test app works with .env.local
- Test env switching works
- Test staging credentials work (if available)
```

**Test Command**:
```bash
npm test -- env-validation.test.ts
npm test -- environment.spec.ts --with-staging-creds || true
```

**Acceptance Checklist**:
- [ ] `.env.local` created with correct dev values
- [ ] `.env.staging` and `.env.production` templates created
- [ ] `.env.example` is comprehensive
- [ ] `.gitignore` includes all .env.* files
- [ ] App loads correctly with each .env

---

### TASK 2.4: Implement Database Migration Script (db:migrate)

**Objective**: Apply pending migrations without full reset

**Description**:
- Create `scripts/supabase/migrate.sh` (Unix)
- Create `scripts/supabase/migrate.ps1` (PowerShell)
- Check for pending migrations
- Apply via `supabase db push --local`
- Display what was applied
- Handle already-applied migrations gracefully
- Preserve existing data

**Success Criteria**:
- ✅ Both scripts created
- ✅ Pending migrations identified and applied
- ✅ Already-applied migrations skipped
- ✅ Output shows what was applied
- ✅ Existing data preserved
- ✅ Idempotent

**Dependencies**:
- Requires TASK 1.8 (migrations exist)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Integration Tests: e2e/db-migrate.spec.ts
- Test applying pending migrations
- Test running when no pending migrations
- Test data is preserved after migration
- Test idempotent (run twice = same result)
```

**Test Command**:
```bash
npm run db:migrate
npm test -- db-migrate.spec.ts
```

**Acceptance Checklist**:
- [ ] Shows new migrations applied
- [ ] Shows message when no pending migrations
- [ ] Can run multiple times safely
- [ ] Data is preserved

---

### TASK 2.5: Implement TypeScript Type Generation (db:types)

**Objective**: Auto-generate TypeScript types from database schema

**Description**:
- Create `scripts/supabase/types.sh` (Unix)
- Create `scripts/supabase/types.ps1` (PowerShell)
- Call Supabase CLI to generate types
- Output to `app/types/supabase-generated.ts`
- Add file header warning against manual edits
- Include all tables, enums, functions
- Ensure types are accurate

**Success Criteria**:
- ✅ Both scripts created
- ✅ TypeScript types generated correctly
- ✅ File header prevents accidental edits
- ✅ All tables represented with Row/Insert/Update types
- ✅ Nullability correctly represented
- ✅ File is importable in TypeScript

**Dependencies**:
- Requires TASK 1.8 (migrations exist and apply)

**Complexity**: 2 points

**Tests Required**:
```typescript
// Unit Tests: scripts/__tests__/types-generation.test.ts
- Test generated file has correct header
- Test generated file is valid TypeScript
- Test generated file imports successfully
- Test types are complete (all tables present)

// Integration Tests: e2e/db-types.spec.ts
- Test db:types generates without errors
- Test types match actual database schema
- Test types include all table columns
- Test nullability is correct
```

**Test Command**:
```bash
npm run db:types
npm test -- types-generation.test.ts
npm test -- db-types.spec.ts
```

**Acceptance Checklist**:
- [ ] `app/types/supabase-generated.ts` created
- [ ] File is valid TypeScript
- [ ] All tables present with Row/Insert/Update types
- [ ] Can import and use types in code
- [ ] Nullability matches database schema

---

### TASK 2.6: Add Environment-Specific npm Scripts

**Objective**: Add npm scripts for environment-aware development

**Description**:
- Add `package.json` scripts:
  - `npm run dev` - dev with local (default)
  - `npm run dev:local` - explicitly local
  - `npm run dev:staging` - staging environment
  - `npm run dev:production` - production environment
- Use cross-env or similar to set VITE_ENVIRONMENT variable
- Scripts automatically load correct .env file
- No changes to app code needed

**Success Criteria**:
- ✅ All four scripts added to package.json
- ✅ Scripts set correct environment variable
- ✅ Dev server starts with correct Supabase URL
- ✅ Works cross-platform (Windows/Unix)
- ✅ Documented in CLAUDE.md or README

**Dependencies**:
- Requires TASK 2.1 (environment config)
- Requires TASK 2.3 (env files)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Integration Tests: e2e/environment-scripts.spec.ts
- Test npm run dev starts with local environment
- Test npm run dev:local works
- Test npm run dev:staging connects to staging URL (if available)
- Test env variable is correctly set
```

**Test Command**:
```bash
npm test -- environment-scripts.spec.ts
```

**Acceptance Checklist**:
- [ ] `npm run dev` works (uses .env.local)
- [ ] `npm run dev:local` works
- [ ] `npm run dev:staging` works (if .env.staging configured)
- [ ] Correct Supabase URL shown in console log

---

### TASK 2.7: Update .gitignore for Environment Files

**Objective**: Ensure environment files never accidentally committed

**Description**:
- Update `.gitignore` to exclude `.env.*` files
- Add pattern: `.env.local`, `.env.staging`, `.env.production`
- Add pattern: `.env.*.local` for override files
- Add pattern: `supabase/.temp/` for local temp data
- Verify .env.example is NOT ignored (should be committed)
- Document in CLAUDE.md

**Success Criteria**:
- ✅ All .env files properly ignored
- ✅ .env.example is committed
- ✅ No .env files in git history (or can be cleaned)
- ✅ Developers can't accidentally push credentials

**Dependencies**: None (independent)

**Complexity**: 1 point

**Tests Required**:
```bash
# Manual verification
git check-ignore .env.local     # should return true
git check-ignore .env.example   # should return false
```

**Acceptance Checklist**:
- [ ] `.env.local` is ignored
- [ ] `.env.staging` is ignored
- [ ] `.env.production` is ignored
- [ ] `.env.example` is NOT ignored
- [ ] No .env files in git status

---

## Phase 3: Advanced Features & Polish (P3 - MEDIUM PRIORITY)

These tasks add advanced capabilities and documentation.

### TASK 3.1: Create Shell Script Wrappers for Windows & macOS

**Objective**: Ensure all platform-specific scripts have both bash and PowerShell versions

**Description**: Review all scripts from Phase 1 & 2:
- Create PowerShell equivalents (.ps1) for all bash scripts (.sh)
- Create bash equivalents for any Windows-only scripts
- Ensure exact feature parity between versions
- Test on all platforms (Windows, macOS, Linux in CI)
- Document platform compatibility matrix

**Success Criteria**:
- ✅ All scripts have .sh and .ps1 versions
- ✅ Behavior is identical across platforms
- ✅ Exit codes match
- ✅ Output format matches
- ✅ Error handling is consistent

**Dependencies**:
- Requires all Phase 1 scripts (TASK 1.1-1.10)
- Requires all Phase 2 scripts (TASK 2.4-2.5)

**Complexity**: 3 points

**Tests Required**:
```typescript
// Cross-Platform Tests: e2e/cross-platform.spec.ts
- Run each script on Windows (PowerShell)
- Run each script on Unix (bash)
- Verify identical output format
- Verify identical exit codes
- Verify identical side effects
```

**Test Command**:
```bash
npm test -- cross-platform.spec.ts --all-platforms
```

**Acceptance Checklist**:
- [ ] All .sh scripts have corresponding .ps1
- [ ] Output format identical across platforms
- [ ] Exit codes identical
- [ ] Tests pass on Windows and Unix

---

### TASK 3.2: Create Supabase CLI Integration Documentation

**Objective**: Document how advanced developers can use Supabase CLI directly

**Description**:
- Create `supabase/CLI-GUIDE.md`
- Document common Supabase CLI commands
- Show how to link to remote Supabase
- Show how to pull schema from production
- Show how to create new migrations
- Show how to reset and restart
- Include troubleshooting

**Success Criteria**:
- ✅ CLI-GUIDE.md created with comprehensive content
- ✅ All common tasks documented
- ✅ Examples provided for each command
- ✅ Troubleshooting section included

**Dependencies**: None (documentation only)

**Complexity**: 2 points

**Tests Required**: None (documentation review)

**Acceptance Checklist**:
- [ ] File created at `supabase/CLI-GUIDE.md`
- [ ] Covers `supabase link`, `supabase pull`, `supabase push`
- [ ] Shows how to create migrations
- [ ] Includes 3+ troubleshooting scenarios

---

### TASK 3.3: Implement CI/CD Integration for Local Supabase

**Objective**: Set up automated testing using local Supabase in CI/CD

**Description**:
- Update `.github/workflows/test.yml`
- Add job to start local Supabase in CI
- Run integration tests against local instance
- Configure test environment variables
- Clean up after tests (no pollution)
- Document in README

**Success Criteria**:
- ✅ GitHub Actions workflow updated
- ✅ Local Supabase starts in CI environment
- ✅ Tests run against local instance
- ✅ Clean test data before/after
- ✅ No manual intervention needed

**Dependencies**:
- Requires all Phase 1 scripts (TASK 1.1-1.10)

**Complexity**: 2 points

**Tests Required**:
```bash
# Manual verification in CI/CD
- Verify workflow file syntax
- Verify Supabase starts in CI
- Verify tests pass in CI environment
- Verify cleanup happens after tests
```

**Acceptance Checklist**:
- [ ] GitHub Actions workflow updated
- [ ] Local Supabase starts in CI
- [ ] Tests run successfully
- [ ] Cleanup prevents data accumulation
- [ ] CI build passes with local Supabase

---

### TASK 3.4: Create Docker Compose Override Configuration

**Objective**: Allow advanced users to customize Docker setup

**Description**:
- Create `docker-compose.override.yml` template
- Allow users to customize ports, volumes, environment
- Document in README
- Handle gracefully when override file missing

**Success Criteria**:
- ✅ Override file template created
- ✅ Can customize ports
- ✅ Can customize volumes
- ✅ Documentation clear
- ✅ Default behavior unchanged if no override

**Dependencies**: None (independent)

**Complexity**: 1 point

**Tests Required**:
```typescript
// Integration Tests: e2e/docker-override.spec.ts
- Test default config (no override)
- Test custom ports via override
- Test custom volumes via override
```

**Acceptance Checklist**:
- [ ] Template created
- [ ] Can be customized
- [ ] Defaults work without override

---

### TASK 3.5: Create Troubleshooting Guide

**Objective**: Document common issues and solutions

**Description**:
- Create `supabase/TROUBLESHOOTING.md`
- Document 15+ common problems and solutions
- Include: Docker issues, port conflicts, migration failures, authentication, etc.
- Provide diagnostic commands
- Link to external resources
- Make searchable/categorized

**Success Criteria**:
- ✅ Comprehensive troubleshooting guide created
- ✅ 15+ scenarios covered
- ✅ Each with clear solution
- ✅ Diagnostic commands provided
- ✅ Well-organized and searchable

**Dependencies**: None (documentation)

**Complexity**: 2 points

**Tests Required**: None (documentation review)

**Acceptance Checklist**:
- [ ] File created at `supabase/TROUBLESHOOTING.md`
- [ ] Covers major issue categories
- [ ] Each scenario has clear solution
- [ ] Includes diagnostic commands

---

### TASK 3.6: Create GitHub Issue Templates

**Objective**: Help users report issues with local setup

**Description**:
- Create `.github/ISSUE_TEMPLATE/local-supabase-issue.md`
- Template guides users to provide diagnostic info
- Includes checklist of info to include
- Links to troubleshooting guide
- Makes efficient issue triage

**Success Criteria**:
- ✅ Issue template created
- ✅ Guides users to provide diagnostic info
- ✅ Includes pre-fill checklist
- ✅ Links to troubleshooting
- ✅ Reduces support burden

**Dependencies**: None (independent)

**Complexity**: 1 point

**Tests Required**: None (documentation)

**Acceptance Checklist**:
- [ ] Template created
- [ ] Users guided to provide diagnostic info
- [ ] Template appears when creating issues

---

### TASK 3.7: Update CLAUDE.md Project Guidelines

**Objective**: Document local Supabase in project guidelines

**Description**:
- Update `CLAUDE.md` with new local Supabase section
- Document environment setup expectations
- Document npm scripts available
- Link to quickstart and troubleshooting
- Update in "Active Technologies" section

**Success Criteria**:
- ✅ CLAUDE.md updated with new section
- ✅ Commands documented
- ✅ Setup expectations clear
- ✅ Links to detailed guides

**Dependencies**: None (documentation)

**Complexity**: 1 point

**Tests Required**: None (documentation)

**Acceptance Checklist**:
- [ ] CLAUDE.md updated
- [ ] Local Supabase documented
- [ ] Links to detailed guides
- [ ] Tech stack listed

---

### TASK 3.8: Create Demo Environment Setup Video/GIF

**Objective**: Create visual walkthrough of local setup

**Description**:
- Record terminal recording of `npm run db:init` → `npm run dev`
- Create GIF showing setup process (~2 minutes)
- Add to README or quickstart guide
- Supply commands users can copy-paste

**Success Criteria**:
- ✅ Video/GIF recording created (<10MB)
- ✅ Shows full setup process
- ✅ Easy to follow
- ✅ Embedded in documentation

**Dependencies**: None (independent)

**Complexity**: 2 points

**Tests Required**: None (visual asset)

**Acceptance Checklist**:
- [ ] Recording created
- [ ] Saved as GIF or optimized video
- [ ] Embedded in README or quickstart.md

---

## Phase 4: Integration & Testing (PARALLEL WITH PHASES 1-3)

These tasks verify everything works together.

### TASK 4.1: Create End-to-End Integration Tests

**Objective**: Test full workflow from init to development

**Description**:
- Create comprehensive E2E test suite
- Test full initialization workflow
- Test environment switching
- Test database operations
- Test authentication flow
- Test data persistence
- Run against all supported platforms

**Success Criteria**:
- ✅ E2E tests created in `e2e/local-supabase-setup.spec.ts`
- ✅ Tests cover full workflow
- ✅ Tests pass on Windows, macOS, Linux
- ✅ Tests are repeatable and isolated

**Complexity**: 3 points

**Tests Required**:
```typescript
// E2E Tests: e2e/local-supabase-setup.spec.ts
- Test complete init workflow
- Test environment switching
- Test login with test credentials
- Test create/read/update/delete operations
- Test data persistence across restarts
```

**Test Command**:
```bash
npm test -- local-supabase-setup.spec.ts --all-platforms
```

**Acceptance Checklist**:
- [ ] E2E tests created
- [ ] Full workflow tested
- [ ] Tests pass on all platforms
- [ ] Tests are repeatable

---

### TASK 4.2: Performance & Load Testing

**Objective**: Ensure local Supabase performs adequately

**Description**:
- Measure setup time (target: <10 min initial, <3 min reset)
- Measure startup time (target: <30 sec)
- Measure query performance on seed data
- Measure API response times
- Document baselines

**Success Criteria**:
- ✅ Setup time <10 minutes (fresh)
- ✅ Setup time <3 minutes (reset)
- ✅ Startup time <30 seconds
- ✅ Query performance acceptable
- ✅ API responses <100ms

**Complexity**: 2 points

**Tests Required**:
```typescript
// Performance Tests: e2e/performance.spec.ts
- Test setup time on fresh environment
- Test reset time
- Test startup time
- Test query performance
- Record baseline metrics
```

**Test Command**:
```bash
npm test -- performance.spec.ts
```

**Acceptance Checklist**:
- [ ] Performance tests created
- [ ] Baselines documented
- [ ] Performance acceptable
- [ ] Metrics tracked over time

---

### TASK 4.3: Documentation Review & Polish

**Objective**: Final review and update of all documentation

**Description**:
- Review all docs for accuracy
- Check all links are valid
- Ensure examples are correct
- Verify all edge cases documented
- Update with any discovered issues
- Final proofreading

**Success Criteria**:
- ✅ All docs reviewed for accuracy
- ✅ All links validated
- ✅ Examples tested and work
- ✅ Edge cases documented
- ✅ No broken references

**Complexity**: 2 points

**Tests Required**:
```bash
# Link checking
npm run lint-links

# Example validation (manual)
- Run all commands from docs
- Verify all steps work
```

**Acceptance Checklist**:
- [ ] All docs reviewed
- [ ] All links working
- [ ] All examples tested
- [ ] No typos or errors

---

## Task Dependencies Map

```
PHASE 1 (Core Infrastructure):
┌─ TASK 1.1 (Platform Router)
├─ TASK 1.2 (Prerequisites Check) → depends on 1.1
├─ TASK 1.3 (DB Start) → depends on 1.1, 1.2
├─ TASK 1.4 (DB Stop) → depends on 1.1
├─ TASK 1.5 (DB Status) → depends on 1.1
├─ TASK 1.6 (Config File)
├─ TASK 1.7 (DB Init) → depends on 1.2, 1.3, 1.6, 1.8, 1.9
├─ TASK 1.8 (Migrations) → independent
├─ TASK 1.9 (Seeding) → depends on 1.3
└─ TASK 1.10 (DB Reset) → depends on 1.8, 1.9

PHASE 2 (Environment Management):
├─ TASK 2.1 (Env Config) → independent
├─ TASK 2.2 (Supabase Client) → depends on 2.1
├─ TASK 2.3 (Env Files) → independent
├─ TASK 2.4 (DB Migrate) → depends on 1.8
├─ TASK 2.5 (DB Types) → depends on 1.8
├─ TASK 2.6 (Env Scripts) → depends on 2.1, 2.3
└─ TASK 2.7 (Gitignore) → independent

PHASE 3 (Advanced):
├─ TASK 3.1 (Shell Wrappers) → depends on all Phase 1 & 2 scripts
├─ TASK 3.2 (CLI Guide) → independent
├─ TASK 3.3 (CI/CD Integration) → depends on Phase 1 scripts
├─ TASK 3.4 (Docker Override) → independent
├─ TASK 3.5 (Troubleshooting) → independent
├─ TASK 3.6 (Issue Templates) → independent
├─ TASK 3.7 (Update CLAUDE.md) → independent
└─ TASK 3.8 (Demo Video) → independent

PHASE 4 (Integration):
├─ TASK 4.1 (E2E Tests) → depends on all Phase 1 scripts
├─ TASK 4.2 (Performance Tests) → depends on all Phase 1 scripts
└─ TASK 4.3 (Doc Review) → depends on all docs
```

## Recommended Execution Order

**Week 1 (Foundation)**:
1. Start with TASK 1.1 (platform router) - enables all others
2. Parallel: TASK 1.6 (config file), TASK 2.3 (env files)
3. Then: TASK 1.2 (prerequisites), TASK 2.1 (env config)
4. Then: TASK 1.3 (start), TASK 1.4 (stop), TASK 1.5 (status)
5. Then: TASK 1.8 (migrations), TASK 1.9 (seeding)
6. Then: TASK 1.7 (init), TASK 1.10 (reset)

**Week 2 (Environment & Polish)**:
1. TASK 2.2 (update Supabase client)
2. TASK 2.4 (migrate), TASK 2.5 (types)
3. TASK 2.6 (npm scripts), TASK 2.7 (gitignore)
4. TASK 3.2 (CLI guide), TASK 3.5 (troubleshooting)
5. TASK 3.7 (CLAUDE.md)

**Week 3 (Testing & Polish)**:
1. TASK 3.1 (shell wrappers - cross-platform)
2. TASK 4.1 (E2E tests)
3. TASK 3.3 (CI/CD integration)
4. TASK 4.2 (performance tests)
5. TASK 4.3 (documentation review)
6. TASK 3.8 (demo video)

---

## Success Criteria Summary

- [ ] All 24 tasks completed
- [ ] All tests passing (unit, integration, E2E)
- [ ] Cross-platform compatibility verified (Windows, macOS, Linux)
- [ ] Documentation complete and reviewed
- [ ] Performance baselines met (<10min setup, <3min reset)
- [ ] First-time setup successful for new developers
- [ ] No commands fail or require manual intervention
- [ ] Clear error messages guide users on failures
- [ ] Environment switching works seamlessly
- [ ] CI/CD integration functional

---

## Task Assignment Guidelines

**For Solo Developer**:
- Focus on Week 1 Week 2 sequence
- Complete all Phase 1 before moving to Phase 2
- Do batch testing at end of each week

**For Team (2+ developers)**:
- Assign one dev to Phase 1 (core scripts)
- Another dev to Phase 2 (environment) in parallel
- Third dev to Phase 3 docs + integrations
- Sync daily on blockers

**Estimated Effort**: 80-120 developer hours total
