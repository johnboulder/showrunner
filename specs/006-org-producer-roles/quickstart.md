# Quickstart: Organization-Based Producer Roles & Shows Navigation

**Feature**: 006-org-producer-roles
**Date**: 2026-03-20

## Prerequisites

- Node.js (latest LTS)
- Supabase CLI (`npx supabase`)
- Local Supabase running (`npx supabase start`)
- Project dependencies installed (`npm install`)

## Development Setup

### 1. Apply database migrations

```bash
# Apply the three new migration files to local Supabase
npx supabase db push
```

This creates:
- `organizations` table
- `organization_members` table
- `org_invitations` table
- `performer_contact_log` table
- `user_preferences` table
- SECURITY DEFINER helper functions
- Updated RLS policies
- Migration of existing producers to default organizations

### 2. Verify migration

```bash
# Connect to local DB and verify
npx supabase db reset  # Full reset if needed
```

Check that:
- Any existing producer users now have an organization in `organizations`
- Their shows have `org_id` populated
- The `user_roles` CHECK constraint no longer includes 'producer'

### 3. Start development server

```bash
npm run dev
```

### 4. Run tests

```bash
# Unit tests (TDD — write first, implement second)
npm test

# Watch mode during development
npm run test:watch

# Coverage report
npm run test:coverage

# E2E tests
npm run test:e2e
```

## Key Implementation Order

1. **SQL migrations** — Create tables, functions, RLS policies, data migration
2. **Type definitions** — `app/types/org-types.ts`
3. **Services** — `org-service.ts`, `contact-log-service.ts`, update `role-service.ts`, `shows-service.ts`
4. **Contexts** — `org-context.tsx`, update `role-context.tsx`
5. **Routes** — Update `routes.ts`, create new route components
6. **Components** — Org switcher, updated nav bar, permalink status badge, updated show instance card
7. **Tests** — Unit tests for all new services/components, integration tests for auth flows

## Verification Checklist

- [ ] Create an organization via the UI
- [ ] Invite a user by email
- [ ] Accept invitation via link
- [ ] Switch between organizations using the nav bar dropdown
- [ ] Verify /shows landing page shows Producing/Performing cards
- [ ] Verify /shows/producing filters to active org's shows
- [ ] Verify /shows/performing shows placeholder
- [ ] Verify nav menu adapts for single-role vs dual-role users
- [ ] Verify show instance card shows confirmation status badges
- [ ] Verify "Send Confirmation" button records contact log entry
- [ ] Verify contact status indicator updates after sending
- [ ] Verify existing shows remain accessible after migration
