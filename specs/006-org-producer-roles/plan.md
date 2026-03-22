# Implementation Plan: Organization-Based Producer Roles & Shows Navigation

**Branch**: `006-org-producer-roles` | **Date**: 2026-03-20 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/006-org-producer-roles/spec.md`

## Summary

Introduce organizations as the primary grouping entity for producers, replacing the flat global "producer" role with org-scoped "producer-admin" and "producer-user" roles. Users can hold multiple roles simultaneously (global performer + org-scoped producer). The /shows route is restructured into /shows/producing and /shows/performing sub-routes with role-aware navigation. The show instance card is enhanced with performer confirmation status indicators, contact tracking, and a "Send Confirmation" button. An organization switcher dropdown is added to the nav bar for multi-org users. Email-based invitations allow producer-admins to add members to their organizations.

## Technical Context

**Language/Version**: TypeScript (latest) with React 19.1 + React Router 7.7
**Primary Dependencies**: React Bootstrap 2.10, Bootstrap 5.3, Supabase JS 2.58, react-icons 5.5
**Storage**: PostgreSQL via Supabase (local dev port 54322, Postgres v17), RLS-enforced
**Testing**: Jest 29.7 + React Testing Library (unit), Playwright 1.58 (e2e), TDD mandated by constitution
**Target Platform**: Web (mobile-responsive), static site deployment with CDN
**Project Type**: Web application (React SPA with Supabase backend)
**Performance Goals**: <3s initial load on 3G, <500ms route navigation, <1s real-time updates
**Constraints**: Supabase free tier optimization (<500MB DB, <2GB bandwidth/month), offline-capable for critical features
**Scale/Scope**: Multi-tenant per organization, existing ~12 routes, ~10 DB tables

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. User-Centric Design | ✅ PASS | Org switcher, role-aware nav, and status indicators serve producer workflow directly |
| II. Authentication-First Security | ✅ PASS | All new routes protected; RLS policies updated for org-scoped access; invitation links are single-use and expire |
| III. Mobile-Responsive Interface | ✅ PASS | Bootstrap 5 responsive patterns used throughout; org switcher works on mobile via dropdown |
| IV. Offline-First Data Management | ⚠ PARTIAL | Active org ID persisted locally for offline context; contact log and status are server-dependent. Acceptable: status indicators degrade gracefully (show last-known state) |
| V. Real-Time Collaboration | ✅ PASS | Supabase real-time subscriptions extended to org membership changes and role updates |
| VI. Cost-Efficient Architecture | ✅ PASS | Uses existing Supabase infrastructure; no new external services. Email invites use Supabase Auth invite mechanism |
| VII. Test-Driven Development | ✅ PASS | TDD methodology applied; 100% unit test coverage targeted; integration tests for auth flows and org membership |

**Gate Result**: PASS — All principles satisfied or acceptably partial (Principle IV is intentionally scoped per spec: "real-time updates are out of scope for this feature").

## Project Structure

### Documentation (this feature)

```text
specs/006-org-producer-roles/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
app/
├── components/
│   ├── nav-bar.tsx                    # MODIFY: Add org switcher dropdown, role-aware Shows link
│   ├── org-switcher.tsx               # NEW: Organization switcher dropdown component
│   └── __tests__/
│       ├── nav-bar.test.tsx           # MODIFY: Add tests for new nav behavior
│       └── org-switcher.test.tsx      # NEW: Org switcher tests
├── contexts/
│   ├── role-context.tsx               # MODIFY: Support multi-role, org-scoped producer checks
│   ├── org-context.tsx                # NEW: Active organization context provider
│   └── __tests__/
│       ├── role-context.test.tsx      # MODIFY: Multi-role tests
│       └── org-context.test.tsx       # NEW: Org context tests
├── routes/
│   ├── routes.ts                      # MODIFY: Add new routes
│   ├── shows/
│   │   ├── shows.tsx                  # MODIFY: Landing page with Producing/Performing cards
│   │   ├── shows-producing.tsx        # NEW: Producing view (migrated from current shows.tsx)
│   │   ├── shows-performing.tsx       # NEW: Performing placeholder page
│   │   ├── manage/
│   │   │   ├── manage-shows.tsx       # MODIFY: Load contact log data
│   │   │   └── components/
│   │   │       ├── show-instance-card.tsx    # MODIFY: Add status indicators, contact tracking, send button
│   │   │       ├── performer-status-badge.tsx # NEW: Confirmation status indicator component
│   │   │       └── __tests__/
│   │   │           ├── show-instance-card.test.tsx     # MODIFY: New indicator tests
│   │   │           └── performer-status-badge.test.tsx # NEW: Badge component tests
│   │   └── __tests__/
│   │       ├── shows.test.tsx                 # MODIFY: Landing page tests
│   │       ├── shows-producing.test.tsx       # NEW: Producing page tests
│   │       └── shows-performing.test.tsx      # NEW: Performing page tests
│   └── org/
│       ├── org-settings.tsx           # NEW: Organization management page
│       ├── org-members.tsx            # NEW: Member management page
│       └── __tests__/
│           ├── org-settings.test.tsx   # NEW
│           └── org-members.test.tsx    # NEW
├── services/
│   ├── role-service.ts                # MODIFY: Multi-role support, org-scoped role checks
│   ├── shows-service.ts              # MODIFY: Org-scoped show queries
│   ├── org-service.ts                # NEW: Organization CRUD, membership, invitations
│   ├── contact-log-service.ts        # NEW: Performer contact log CRUD
│   └── __tests__/
│       ├── role-service.test.ts       # MODIFY: Multi-role tests
│       ├── shows-service.test.ts      # MODIFY: Org-scoped query tests
│       ├── org-service.test.ts        # NEW: Org service tests
│       └── contact-log-service.test.ts # NEW: Contact log tests
└── types/
    └── org-types.ts                   # NEW: Organization, membership, invitation types

sql/
├── 13_organizations.sql               # NEW: Organizations table, org_members, org_invitations
├── 14_performer_contact_log.sql        # NEW: Contact log table
└── 15_migrate_producers_to_orgs.sql    # NEW: Migration script for existing producers

supabase/migrations/
├── 20260320000000_organizations.sql              # NEW
├── 20260320010000_performer_contact_log.sql      # NEW
└── 20260320020000_migrate_producers_to_orgs.sql  # NEW
```

**Structure Decision**: Follows the existing app/ structure conventions. New org management pages under `app/routes/org/`. New services follow existing patterns in `app/services/`. SQL migrations maintain the sequential numbering convention. All new components are kebab-case per project convention.

## Complexity Tracking

> No constitution violations to justify.

## Post-Design Constitution Re-Check

*Re-evaluation after Phase 1 design artifacts are complete.*

| Principle | Status | Post-Design Notes |
|-----------|--------|-------------------|
| I. User-Centric Design | ✅ PASS | Org switcher, role-adaptive nav, and status badges all directly serve producer/performer workflows. No unnecessary complexity in UI. |
| II. Authentication-First Security | ✅ PASS | All new routes use ProtectedRoute. RLS enforced via SECURITY DEFINER functions. Invitation tokens are single-use, time-expiring, and cryptographically random. Org membership checked server-side. |
| III. Mobile-Responsive Interface | ✅ PASS | Org switcher uses Bootstrap NavDropdown (responsive). Show instance card badges use react-icons + Bootstrap badges (responsive). All new pages use existing responsive layout. |
| IV. Offline-First Data Management | ⚠ PARTIAL | Active org ID stored in localStorage for instant reads. Show data requires network. Contact log write requires network. Acceptable per spec scope. |
| V. Real-Time Collaboration | ✅ PASS | Existing Supabase real-time pattern available for org membership changes. Not adding new real-time subscriptions in this feature (per spec: real-time out of scope). |
| VI. Cost-Efficient Architecture | ✅ PASS | 5 new tables within Supabase free tier. No new external services. Email invitations use simple tokens (no third-party email service required — wiring to actual email is future scope). SECURITY DEFINER functions add minimal overhead. |
| VII. Test-Driven Development | ✅ PASS | All new services, components, and routes have corresponding test files in the project structure. TDD workflow: tests first, implementation second. |

**Post-Design Gate Result**: PASS — Design aligns with all constitutional principles.
