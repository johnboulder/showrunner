# Feature Specification: Local Supabase Development Environment

**Feature Branch**: `003-local-supabase-development`  
**Created**: 2026-02-22  
**Status**: Draft  
**Input**: User description: "Create scripts, tooling, and environment configurable settings to enable developers to initialize, run, and connect to a local supabase database. We should be able to specify configurations that will allow us to switch between live supabase instances, and local instances. We should also have scripts that include initial setup. Additionally, we need to be able to set things up such that authentication still works correctly."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - First-Time Local Setup (Priority: P1)

A new developer joins the project and needs to set up a local development environment. They should be able to run a single command that initializes a local Supabase instance with all necessary schema, seed data, and authentication configured.

**Why this priority**: This is the most critical story because it enables all other development workflows. Without a working local environment, developers cannot contribute to the project. This directly impacts developer onboarding time and team velocity.

**Independent Test**: Can be fully tested by cloning the repository on a fresh machine, running the initialization script, and verifying that the application starts and can authenticate users against the local Supabase instance. Delivers immediate value by providing a working development environment.

**Acceptance Scenarios**:

1. **Given** a developer has Docker installed and cloned the repository, **When** they run `npm run db:init`, **Then** a local Supabase instance starts with all migrations applied and test users created
2. **Given** the local Supabase instance is running, **When** the developer runs `npm run dev`, **Then** the application connects to the local database and authentication works correctly
3. **Given** the initialization completes, **When** the developer opens the Supabase Studio UI, **Then** they can browse tables, view data, and manage the local database
4. **Given** an error occurs during initialization, **When** the script detects the issue, **Then** it provides clear error messages with troubleshooting steps

---

### User Story 2 - Environment Switching (Priority: P2)

A developer needs to switch between working with their local Supabase instance for feature development and connecting to a live staging environment for testing integration with real data or debugging production issues.

**Why this priority**: This is critical for testing workflows and debugging, but depends on having a working local setup first. Enables developers to validate their changes against production-like environments without risking live data.

**Independent Test**: Can be tested independently by starting with a local environment, switching to staging via environment variable or command, and verifying the application connects to the correct Supabase instance. Delivers value by enabling safe testing against live-like data.

**Acceptance Scenarios**:

1. **Given** a local environment is running, **When** the developer sets `SUPABASE_ENV=local` and runs the app, **Then** it connects to localhost Supabase
2. **Given** the developer wants to test against staging, **When** they set `SUPABASE_ENV=staging` and run the app, **Then** it connects to the staging Supabase instance
3. **Given** environment variables are set, **When** the application starts, **Then** it displays which Supabase environment it's connected to in the console
4. **Given** switching between environments, **When** authentication occurs, **Then** user sessions are properly scoped to the active environment
5. **Given** no environment is specified, **When** the application starts, **Then** it defaults to local development and warns the developer

---

### User Story 3 - Database Reset and Seeding (Priority: P2)

A developer needs to reset their local database to a clean state during development, either to test migrations, reproduce bugs, or start fresh after testing destructive operations.

**Why this priority**: Essential for maintaining a consistent development experience and testing database migrations. Prevents developers from having to manually fix corrupted local data or delete Docker volumes.

**Independent Test**: Can be tested by modifying local data, running the reset script, and verifying that the database returns to the initial seeded state with all migrations applied. Delivers value by reducing time spent maintaining local environments.

**Acceptance Scenarios**:

1. **Given** local data has been modified, **When** the developer runs `npm run db:reset`, **Then** the database is dropped, recreated, all migrations are applied, and seed data is restored
2. **Given** the developer wants to test fresh migrations, **When** they run `npm run db:migrate`, **Then** only pending migrations are applied to the local database
3. **Given** the developer needs test data, **When** they run `npm run db:seed`, **Then** predefined test users and initial data are created
4. **Given** a reset is in progress, **When** the application is running, **Then** it gracefully handles the connection loss and reconnects when the database is ready

---

### User Story 4 - Supabase CLI Integration (Priority: P3)

A developer wants to manage their local Supabase instance using the official Supabase CLI for advanced operations like generating TypeScript types from the schema, managing migrations, or inspecting database state.

**Why this priority**: Provides advanced tooling for power users but is not essential for basic development. Most developers can work effectively with just the initialization and reset scripts.

**Independent Test**: Can be tested by installing the Supabase CLI, running CLI commands against the local instance, and verifying operations like type generation and migration creation work correctly. Delivers value by enabling advanced database workflows.

**Acceptance Scenarios**:

1. **Given** the local Supabase instance is running, **When** the developer runs `npx supabase status`, **Then** they see the connection details and service status
2. **Given** schema changes are made, **When** the developer runs `npx supabase db diff`, **Then** a migration file is generated with the changes
3. **Given** a developer needs TypeScript types, **When** they run `npm run db:types`, **Then** TypeScript types are generated from the current schema
4. **Given** the developer wants to view logs, **When** they run `npx supabase logs`, **Then** they can see realtime logs from all Supabase services

---

### User Story 5 - CI/CD Environment Testing (Priority: P3)

The CI/CD pipeline needs to run tests against a local Supabase instance to validate migrations, test database operations, and ensure authentication works correctly without depending on external services.

**Why this priority**: Important for reliable CI/CD but can initially be handled by testing against a dedicated test instance. Local CI testing reduces dependencies and improves pipeline reliability.

**Independent Test**: Can be tested by configuring the CI pipeline to use local Supabase, running all tests, and verifying they pass without external network dependencies. Delivers value by making CI deterministic and faster.

**Acceptance Scenarios**:

1. **Given** a CI workflow runs, **When** it executes the setup step, **Then** a local Supabase instance starts in headless mode
2. **Given** the local instance is running in CI, **When** tests execute, **Then** they connect to the CI Supabase instance
3. **Given** tests complete, **When** the CI job finishes, **Then** the Supabase instance is cleanly shut down
4. **Given** multiple CI jobs run in parallel, **When** they start Supabase instances, **Then** each job gets isolated database instances on different ports

---

### Edge Cases

- What happens when Docker is not installed or running?
  - Script should detect Docker availability and provide installation instructions
  
- How does the system handle port conflicts (Supabase default ports already in use)?
  - Script should detect port conflicts and offer to use alternative ports or stop conflicting services
  
- What happens when switching environments while the application is running?
  - Application should detect environment changes and warn developer to restart, or auto-reconnect if feasible
  
- How are secrets managed when switching between local and live environments?
  - Environment-specific credentials should never be committed; use .env.local for local, separate env files for staging/production
  
- What happens if migrations fail during initialization?
  - Script should rollback, provide detailed error messages, and preserve logs for debugging
  
- How do developers handle schema changes made directly in Supabase Studio?
  - Documentation should guide developers to generate migrations from their changes using `supabase db diff`
  
- What happens when local data conflicts with production schema?
  - Reset script should provide options to backup local data before destroying it

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a single command (`npm run db:init`) that initializes a complete local Supabase environment including PostgreSQL, API server, Auth server, and Storage
- **FR-002**: System MUST apply all SQL migrations in `sql/` directory during initialization in sequential order
- **FR-003**: System MUST create test user accounts with known credentials during initialization for development testing
- **FR-004**: System MUST support environment switching via configuration (e.g., `SUPABASE_ENV=local|staging|production`)
- **FR-005**: System MUST validate environment configuration on application startup and fail fast with clear errors if misconfigured
- **FR-006**: System MUST provide a script (`npm run db:reset`) that drops and recreates the local database with fresh migrations and seed data
- **FR-007**: System MUST preserve environment configurations in .env files that are gitignored
- **FR-008**: System MUST provide .env.example files showing required configuration for each environment
- **FR-009**: Authentication MUST work correctly against both local and live Supabase instances without code changes
- **FR-010**: System MUST detect Docker availability before attempting to start local Supabase
- **FR-011**: System MUST provide a command (`npm run db:stop`) to cleanly shut down the local Supabase instance
- **FR-012**: System MUST expose Supabase Studio UI for local database browsing (typically on port 54323)
- **FR-013**: System MUST generate TypeScript types from the database schema via `npm run db:types`
- **FR-014**: Scripts MUST be cross-platform compatible (Windows PowerShell, macOS/Linux bash)
- **FR-015**: System MUST log the active Supabase environment (local/staging/production) on application startup
- **FR-016**: Local Supabase instance MUST use consistent ports (PostgreSQL: 54322, API: 54321, Auth: 9999) unless overridden
- **FR-017**: System MUST support running migrations incrementally via `npm run db:migrate`
- **FR-018**: System MUST provide a seed script (`npm run db:seed`) for creating test data independently
- **FR-019**: System MUST validate that required Supabase environment variables are present before starting the application
- **FR-020**: System MUST provide clear documentation for all database management commands

### Key Entities

- **Environment Configuration**: Represents the target Supabase instance (local/staging/production) with connection details, API keys, and URLs
- **Migration**: SQL file containing database schema changes, executed in sequential order, tracked by version number
- **Seed Data**: Predefined test data including users, shows, and related entities for development and testing
- **Local Supabase Instance**: Docker-based local deployment of Supabase services with isolated database state

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new developer can set up a working local Supabase environment in under 10 minutes from clone to running application
- **SC-002**: Developers can switch between local and staging environments in under 30 seconds with a single command or environment variable change
- **SC-003**: 100% of database migrations succeed when run via `npm run db:init` on fresh install
- **SC-004**: All existing integration and E2E tests pass when run against local Supabase instance
- **SC-005**: Zero Supabase-related configuration is committed to version control (all credentials in gitignored files)
- **SC-006**: Developers can reset their local database in under 60 seconds via `npm run db:reset`
- **SC-007**: Documentation enables 90% of developers to troubleshoot common setup issues without external help
- **SC-008**: Scripts execute successfully on Windows (PowerShell), macOS (bash), and Linux (bash) without modification
- **SC-009**: CI pipeline can provision and test against local Supabase instance in under 3 minutes
- **SC-010**: TypeScript type generation completes in under 10 seconds via `npm run db:types`

## Technical Approach *(optional, high-level only)*

### Environment Configuration Strategy

- Use `SUPABASE_ENV` environment variable to determine target (local/staging/production)
- Load environment-specific variables from `.env.{environment}` files
- Fall back to `.env.local` for local development
- Validate required variables on application startup

### Local Supabase Setup

- Utilize Supabase CLI's `supabase start` for local instance provisioning
- Docker Compose configuration for service management
- Custom initialization scripts to apply migrations and seed data
- Health check endpoints to verify service availability

### Migration Management

- SQL files in `sql/` directory numbered sequentially (01, 02, 03...)
- Migration tracking via Supabase's built-in schema_migrations table
- Rollback capability for failed migrations
- Diff generation for schema changes made in Studio

### Cross-Platform Compatibility

- Detect operating system and use appropriate shell scripts (PowerShell vs bash)
- Abstract Docker commands through npm scripts
- Provide Windows-specific troubleshooting documentation

### Testing Integration

- Mock Supabase client for unit tests
- Local instance for integration and E2E tests
- CI-specific configuration for isolated test databases
- Test data factories for consistent seed data

## Open Questions

- **Q1**: Should we support running multiple local Supabase instances simultaneously for parallel feature development?
- **Q2**: What's the preferred approach for handling database backups of local development data?
- **Q3**: Should we include a web UI for managing environment configurations, or is CLI sufficient?
- **Q4**: How should we handle conflicting schema changes when multiple developers are working on migrations?
- **Q5**: Should we integrate with Supabase Cloud dashboard for managing staging/production, or keep it separate?
- **Q6**: What's the minimum Docker version we should support?
- **Q7**: Should we cache Docker images to speed up initialization?
- **Q8**: How should we handle Row Level Security (RLS) policies during local development vs production?

## Out of Scope

- Automated database migration rollbacks in production (manual process)
- Real-time synchronization between local and cloud instances
- Automated backup and restore of production data to local
- Visual database schema designer (use Supabase Studio)
- Performance profiling and query optimization tools
- Multi-region Supabase deployment management
- Automated scaling configuration for production instances
- Database replication setup between environments

## Dependencies

- Docker Desktop (or Docker Engine) installed and running
- Node.js 18+ and npm 9+
- Supabase CLI (installed via npm or standalone)
- Sufficient disk space for Docker images (~2GB)
- Network access for initial Docker image pulls

## References

- [Supabase Local Development](https://supabase.com/docs/guides/cli/local-development)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- Existing `scripts/start-supabase.sh` (needs enhancement)
- Current `sql/` migration files
- `.env.example` (needs environment-specific versions)
