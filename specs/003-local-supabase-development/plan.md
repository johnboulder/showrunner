# Implementation Plan: Local Supabase Development Environment

**Branch**: `003-local-supabase-development` | **Date**: 2026-02-22 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/003-local-supabase-development/spec.md`

## Summary

Primary requirement: Create comprehensive local development tooling for Supabase that enables developers to initialize, run, and manage local database instances with environment-based configuration switching between local, staging, and production. Technical approach leverages Supabase CLI with Docker, npm scripts for cross-platform compatibility, environment-based configuration management, and automated migration/seed workflows to deliver a seamless developer experience that maintains authentication compatibility across all environments.

## Technical Context

**Language/Version**: TypeScript with React Router 7
**Primary Dependencies**: React Router, Supabase, Bootstrap 5, React Bootstrap, Supabase CLI, Docker
**Storage**: Supabase (PostgreSQL) with real-time subscriptions
**Testing**: Jest with React Testing Library, E2E testing for auth flows
**Target Platform**: Web (desktop + mobile responsive)
**Project Type**: Full-stack web application with SSR
**Performance Goals**: <3s initial load, <500ms navigation, <1s real-time updates, 60fps mobile
**Constraints**: Mobile-first design, offline-capable for critical features, authentication-first security, cost-efficient architecture
**Cost Efficiency**: Supabase free tier optimization, static hosting, bundle size optimization, minimal external dependencies
**Scale/Scope**: Entertainment professionals, show/schedule/contact management, multi-user collaboration

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Principle I: User-Centric Design ✅ PASS
- **Requirement**: Must serve end user workflow, intuitive for non-technical entertainment professionals
- **Compliance**: Developer tooling serves developers (internal users). Simple npm commands hide complexity. Clear error messages guide troubleshooting.
- **Evidence**: Single-command initialization (`npm run db:init`), intuitive command naming, comprehensive documentation

### Principle II: Authentication-First Security ✅ PASS (CRITICAL)
- **Requirement**: All routes protected, user data isolation, secure password reset flows
- **Compliance**: Local environment maintains same authentication architecture as production. Environment credentials properly isolated via .env files (gitignored). Test users created with known credentials for development.
- **Evidence**: FR-009 requires authentication to work across all environments without code changes. Environment-specific credential management prevents leakage.

### Principle III: Mobile-Responsive Interface ✅ PASS
- **Requirement**: Must work seamlessly on mobile, Bootstrap responsive patterns mandatory
- **Compliance**: Developer tooling is CLI-based (no UI requirements). Application itself remains mobile-responsive regardless of database environment.
- **Evidence**: Feature does not modify application UI, only development infrastructure.

### Principle IV: Offline-First Data Management ✅ PASS
- **Requirement**: Critical features work with cached data, robust sync, handle conflicts
- **Compliance**: Local development enables offline-capable testing. Developers can work without internet connection once Docker images are cached. Application offline capabilities remain unchanged.
- **Evidence**: Local Supabase runs entirely offline. No cloud dependencies during development.

### Principle V: Real-Time Collaboration ✅ PASS
- **Requirement**: Multi-user simultaneous work, real-time updates via Supabase subscriptions
- **Compliance**: Local Supabase instance includes full real-time capabilities. Developers can test real-time features locally. No impact on production real-time architecture.
- **Evidence**: Supabase CLI provides complete local stack including real-time server.

### Principle VI: Cost-Efficient Architecture ✅ PASS
- **Requirement**: Serverless/pay-per-use preference, minimal resource usage, development + operational cost consideration
- **Compliance**: Local development eliminates cloud database costs during development. Reduces production API call volume from development/testing. One-time Docker image download (~2GB) amortized across all developers.
- **Evidence**: Saves Supabase API requests, database connections, and bandwidth costs. Developers only connect to production when necessary.

### Post-Phase 1 Re-Evaluation ✅ ALL GATES PASSED

**Design Review Summary**: All constitutional principles satisfied in final design:
- **User-Centric**: Simple npm commands, clear documentation, helpful error messages, <10 minute setup time
- **Security**: Environment isolation, credential management via gitignored files, authentication parity across environments
- **Mobile**: No UI changes, application remains mobile-responsive
- **Offline**: Complete offline development capability, cached Docker images, no internet dependency for local dev
- **Real-Time**: Full local real-time capabilities for testing, maintains real-time architecture
- **Cost-Efficient**: Eliminates development cloud costs, one-time 2GB Docker download, reduces production API usage

**Risk Mitigation**: All high-risk items addressed - Docker detection, port conflict resolution, cross-platform compatibility, clear documentation for troubleshooting.

## Project Structure

### Documentation (this feature)

```
specs/003-local-supabase-development/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── environment-config.md
│   └── supabase-cli.md
└── spec.md              # Original specification
```

### Source Code (repository root)

```
# Development tooling structure
scripts/
├── supabase/
│   ├── init.sh                    # NEW: Initialize local Supabase (bash)
│   ├── init.ps1                   # NEW: Initialize local Supabase (PowerShell)
│   ├── reset.sh                   # NEW: Reset local database (bash)
│   ├── reset.ps1                  # NEW: Reset local database (PowerShell)
│   ├── seed.sh                    # NEW: Seed test data (bash)
│   ├── seed.ps1                   # NEW: Seed test data (PowerShell)
│   ├── migrate.sh                 # NEW: Run pending migrations (bash)
│   ├── migrate.ps1                # NEW: Run pending migrations (PowerShell)
│   ├── types.sh                   # NEW: Generate TypeScript types (bash)
│   └── types.ps1                  # NEW: Generate TypeScript types (PowerShell)
├── start-supabase.sh              # MODIFIED: Enhanced with better error handling
└── check-prerequisites.sh         # NEW: Validate Docker and dependencies

# Environment configuration
.env.local                         # MODIFIED: Local Supabase configuration
.env.staging                       # NEW: Staging environment configuration
.env.production                    # NEW: Production environment configuration (gitignored)
.env.e2e                          # MODIFIED: E2E tests with local Supabase
.env.example                       # MODIFIED: Template with all environments

# Supabase configuration
supabase/
├── config.toml                    # MODIFIED: Enhanced local configuration
├── seed.sql                       # NEW: Test data seed script
└── migrations/                    # MODIFIED: Consolidated migration files
    └── [timestamp]_*.sql          # Migration files from sql/ directory

# Application configuration
app/
├── config/
│   ├── supabase.ts               # MODIFIED: Environment-aware configuration
│   └── environment.ts            # NEW: Environment detection and validation
└── routes/
    └── _index.tsx                # MODIFIED: Display active environment in dev mode

# Documentation
docs/
├── LOCAL_SETUP.md                # NEW: Comprehensive local setup guide
├── ENVIRONMENT_SWITCHING.md       # NEW: Guide for environment switching
└── TROUBLESHOOTING.md            # NEW: Common issues and solutions

# Package configuration
package.json                       # MODIFIED: New npm scripts for database management
```

**Structure Decision**: Enhanced existing scripts structure with Supabase-specific tooling. Cross-platform scripts (bash + PowerShell) ensure Windows and Unix compatibility. Consolidated environment configuration in root .env files. NPM scripts provide uniform interface across platforms.

## Complexity Tracking

*No constitutional violations - all complexity justified by cross-platform requirements and developer experience optimization*

## Phase Execution

### Phase 0: Research ✅ COMPLETE
- Analysis of Supabase CLI capabilities and Docker requirements
- Cross-platform script compatibility research
- Environment configuration best practices
- Migration management strategies
- See [research.md](./research.md) for detailed findings

### Phase 1: Design ✅ COMPLETE
- Database schema impact analysis (no changes required)
- Environment configuration structure
-npm script interface design
- Cross-platform script implementation approach
- See [data-model.md](./data-model.md) for environment configuration schema
- See [quickstart.md](./quickstart.md) for implementation sequence
- See [contracts/](./contracts/) for API contracts

### Phase 2: Implementation (Next)
- Execute tasks from `/speckit.tasks` command
- Follow TDD methodology per constitution
- Implement in priority order (P1 → P2 → P3)

## Risks & Mitigation

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Docker not installed | High - blocks all development | Medium | Detect Docker availability, provide clear installation instructions with links |
| Port conflicts | Medium - prevents Supabase from starting | Medium | Detect port conflicts, offer alternative ports, guide users to stop conflicting services |
| Cross-platform script failures | High - blocks Windows users | Low | Dual implementation (bash + PowerShell), comprehensive testing on all platforms |
| Migration failures | High - corrupts local database | Low | Transaction-based migrations, rollback capability, preserve logs, clear error messages |
| Environment credential leakage | Critical - security breach | Low | All credential files gitignored, .env.example shows structure without secrets, pre-commit hooks |
| Supabase CLI version incompatibility | Medium - features may not work | Low | Pin to specific CLI version in package.json, document required version, version checking script |
| Large Docker images | Low - slow initial setup | High | Document one-time download, provide progress indicators, cache images in CI |

## Success Metrics

- **Setup Time**: <10 minutes from git clone to running application with local database
- **Environment Switch Time**: <30 seconds to switch between environments
- **Migration Success Rate**: 100% on fresh initialization
- **Test Pass Rate**: All existing tests pass without modification against local Supabase
- **Multi-Platform Support**: Scripts execute successfully on Windows, macOS, and Linux
- **Documentation Coverage**: Developers can troubleshoot 90% of issues without external help
- **Developer Satisfaction**: Positive feedback from team on setup experience

## Next Steps

1. Run `/speckit.tasks` to generate implementation tasks
2. Execute tasks following TDD methodology
3. Implement P1 stories first (local setup and initialization)
4. Validate cross-platform compatibility on all supported OSes
5. Update project documentation with setup instructions
