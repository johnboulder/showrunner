# Implementation Plan: Fine-Grained Authorization & User Management

**Branch**: `002-fine-grained-authorization` | **Date**: 2025-10-10 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-fine-grained-authorization/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Primary requirement: Implement comprehensive role-based access control system with Admin, Moderator, Performer, and Producer roles, including user management interface, performer profiles, calendar scheduling, contact import, and booking notifications. Technical approach leverages Supabase Row Level Security (RLS) policies, React Router protected routes, and context-based permission checks to deliver mobile-responsive authorization system that maintains cost efficiency within free tier constraints.

## Technical Context

**Language/Version**: TypeScript with React Router 7
**Primary Dependencies**: React Router, Supabase, Bootstrap 5, React Bootstrap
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
- **Compliance**: Role-based interface simplifies user experience by showing only relevant features. User management page follows familiar patterns. Performer profiles align with industry workflows.
- **Evidence**: 8 user stories prioritized by user value (P1-P3), acceptance scenarios focus on user workflows

### Principle II: Authentication-First Security ✅ PASS (CRITICAL)
- **Requirement**: All routes protected, user data isolation, secure password reset flows
- **Compliance**: All new routes will use existing ProtectedRoute component, RLS policies ensure data isolation, role checks prevent unauthorized access
- **Evidence**: Feature spec includes role-based route protection, access denied scenarios for unauthorized users

### Principle III: Mobile-Responsive Interface ✅ PASS
- **Requirement**: Must work seamlessly on mobile, Bootstrap responsive patterns mandatory
- **Compliance**: All new components use Bootstrap 5 responsive grid, mobile-first design for calendar view, touch-friendly interface elements
- **Evidence**: Specification includes mobile calendar view, responsive performer card layouts

### Principle IV: Offline-First Data Management ✅ PASS
- **Requirement**: Critical features work with cached data, robust sync, handle conflicts
- **Compliance**: Role permissions cached in localStorage with 5-minute TTL, user lists cached for offline viewing. Contact import has conflict resolution with optimistic updates and manual review options.
- **Evidence**: Research.md documents offline caching strategy, RoleCache implementation with expiration, conflict resolution for contact imports with "server-wins" and "manual-review" options

### Principle V: Real-Time Collaboration ✅ PASS
- **Requirement**: Multi-user simultaneous work, real-time updates via Supabase subscriptions
- **Compliance**: Role changes broadcast via Supabase real-time, booking notifications use real-time channels, calendar updates sync across clients
- **Evidence**: Feature spec includes real-time booking notifications and collaborative calendar management

### Principle VI: Cost-Efficient Architecture ✅ PASS
- **Requirement**: Serverless/pay-per-use preference, minimal resource usage, development + operational cost consideration
- **Compliance**: Uses existing Supabase instance (no new services), leverages RLS for security (no additional auth service), minimal new dependencies
- **Evidence**: Feature builds on existing infrastructure, RLS policies are server-free, static asset optimization planned

### Post-Phase 1 Re-Evaluation ✅ ALL GATES PASSED

**Design Review Summary**: All constitutional principles satisfied in final design:
- **User-Centric**: Role-based UI simplifies experience, mobile-first calendar design, intuitive performer profiles
- **Security**: RLS policies + application-level checks, comprehensive audit trail, session-aware role updates  
- **Mobile**: Bootstrap responsive grid, progressive loading, touch-friendly calendars, offline capability
- **Offline**: 5-minute role caching, optimistic updates, robust conflict resolution, clear offline indicators
- **Real-Time**: Supabase subscriptions for role changes, booking notifications, calendar collaboration
- **Cost-Efficient**: ~45KB bundle increase, optimized Supabase usage, no new service dependencies, free tier compatible

**Risk Mitigation**: All high-risk items addressed with fallback strategies and performance budgets defined.

## Project Structure

### Documentation (this feature)

```
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```
app/
├── components/
│   ├── UserManagementPage.tsx       # NEW: Admin interface for role management
│   ├── PerformerProfileCard.tsx     # NEW: Performer profile display component
│   ├── CalendarView.tsx             # NEW: Schedule calendar with role-based permissions
│   ├── ContactImport.tsx            # NEW: CSV/VCard contact import interface
│   ├── BookingNotification.tsx      # NEW: Notification component for bookings
│   └── RoleBasedNav.tsx             # MODIFIED: Enhanced NavBar with role visibility
├── contexts/
│   ├── RoleContext.tsx              # NEW: Role permission management context
│   └── NotificationContext.tsx      # NEW: Real-time booking notification context
├── routes/
│   ├── admin.users.tsx              # NEW: User management admin route
│   ├── performers.$id.tsx           # NEW: Individual performer profile route
│   ├── calendar.tsx                 # NEW: Calendar schedule management route
│   ├── contacts.import.tsx          # NEW: Contact import utility route
│   └── shows.book.tsx               # NEW: Booking interface route
├── services/
│   ├── roleService.ts               # NEW: Role management and permission checking
│   ├── performerService.ts          # NEW: Performer profile CRUD operations
│   ├── calendarService.ts           # NEW: Calendar and scheduling operations
│   ├── contactService.ts            # NEW: Contact import and management
│   └── notificationService.ts       # NEW: Booking notification system
├── hooks/
│   ├── useRole.ts                   # NEW: Role permission checking hook
│   ├── usePerformers.ts             # NEW: Performer data management hook
│   └── useNotifications.ts          # NEW: Real-time notification subscription hook
└── types/
    ├── roles.ts                     # NEW: TypeScript interfaces for role system
    ├── performers.ts                # NEW: Performer profile type definitions
    └── notifications.ts             # NEW: Booking notification type definitions

sql/
├── 03_role_system.sql               # NEW: Role tables and RLS policies
├── 04_performer_profiles.sql        # NEW: Performer profile schema
├── 05_calendar_permissions.sql      # NEW: Calendar access control
├── 06_contact_management.sql        # NEW: Contact storage and import tracking
└── 07_notification_system.sql      # NEW: Booking notification tables
-->

```
# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)
src/
├── models/
├── services/
├── cli/
└── lib/

tests/
├── contract/
├── integration/
└── unit/

# [REMOVE IF UNUSED] Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/

# [REMOVE IF UNUSED] Option 3: Mobile + API (when "iOS/Android" detected)
api/
└── [same as backend above]

ios/ or android/
└── [platform-specific structure: feature modules, UI flows, platform tests]
```

**Structure Decision**: [Document the selected structure and reference the real
directories captured above]

## Complexity Tracking

*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
