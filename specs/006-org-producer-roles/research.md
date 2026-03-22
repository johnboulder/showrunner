# Research: Organization-Based Producer Roles & Shows Navigation

**Feature**: 006-org-producer-roles
**Date**: 2026-03-20
**Status**: Complete

## Research Areas

### 1. Multi-Tenant RLS Pattern for Organization-Based Access Control

**Decision**: Use SECURITY DEFINER helper functions for org membership checks, consistent with the existing codebase pattern.

**Rationale**: The project already solved recursive RLS issues in sql/07_fix_user_roles_policies.sql using SECURITY DEFINER functions (`get_user_role()`, `user_has_role_or_higher()`). The same pattern extends naturally to organizations:
- A `get_user_org_ids()` SECURITY DEFINER function returns UUID array of user's active org memberships
- RLS policies use `org_id = ANY(public.get_user_org_ids())` — no recursive subqueries
- A `user_has_org_role()` function checks role within a specific org
- `SET search_path = public` prevents search path attacks

**Alternatives considered**:
- Direct subquery in RLS USING clause: Rejected — causes recursive RLS evaluation, same problem solved in sql/07
- Storing org_ids in JWT claims via custom hook: Rejected — requires server-side hook complexity, claims stale when membership changes
- Separate schema per organization: Rejected — massive over-engineering for this scale

### 2. Organization Invitation System

**Decision**: Custom invitation table with secure tokens + Supabase Auth trigger for auto-join on signup.

**Rationale**: Supabase's built-in `inviteUserByEmail` creates auth.users entries regardless of acceptance and has no org context support. A custom table provides:
- Pre-assignment of org role before user exists
- Single-use, time-expiring tokens (7-day default)
- Tracking of pending/accepted/revoked invitations
- Auto-join trigger on auth.users INSERT for new signups
- Existing users can accept by visiting the invite link and being matched by email

**Alternatives considered**:
- Supabase Auth `inviteUserByEmail` only: Rejected — no org pre-assignment, pollutes auth.users with unaccepted invites
- Magic link + manual join: Rejected — requires extra manual step after login, poor UX
- Add-by-username/email (no invite flow): Rejected — user explicitly requested email-based invitations

### 3. Active Organization Persistence Strategy

**Decision**: React Context with localStorage for fast reads, synced to a `user_preferences` table for persistence across devices.

**Rationale**: The project uses React Context extensively (AuthProvider, RoleProvider). Adding an OrgProvider follows this pattern. localStorage provides instant reads on page load without a DB round-trip, while the DB table ensures the selection persists across devices and browser clears.

**Alternatives considered**:
- Supabase user_metadata on the JWT: Rejected — requires updateUser call which re-encodes JWT, adds latency on every org switch, and metadata changes require session refresh
- localStorage only: Rejected — doesn't persist across devices
- user_preferences table only: Rejected — requires DB query on every page load before rendering org context
- URL-based org context (/org/:orgId/shows): Rejected — clutters every route, breaks existing bookmark/link patterns

### 4. Contact Log Table Design

**Decision**: Append-only log table (`performer_contact_log`) tracking individual contact attempts per performer per show instance. A materialized view or query provides the "latest contact" for card display.

**Rationale**: An append-only log preserves full contact history (needed for "last contacted" timestamps and future audit/reporting). The spec requires showing method and timestamp of last contact — this is a simple `DISTINCT ON (performer_id, show_instance_id) ORDER BY contacted_at DESC` query. The "Send Confirmation" button creates a new log entry rather than updating an existing record.

**Alternatives considered**:
- Boolean `is_contacted` flag on show_instance_performers: Rejected — loses history, can't show "when last contacted" or method
- Separate `confirmation_requests` table: Rejected — over-segmented; confirmation requests are just a type of contact log entry
- JSONB array on show_instance_performers: Rejected — harder to query, no referential integrity, poor indexing

### 5. Role System Migration Strategy

**Decision**: Keep the existing `user_roles` table for global roles (admin, moderator, performer). Producer roles move to `organization_members.role`. The `user_roles` table CHECK constraint is updated to remove 'producer'. Existing producers get migrated to a default organization.

**Rationale**: The spec requires:
- Admin/moderator remain global, orthogonal to org roles
- Performer remains global
- Producer splits into org-scoped producer-admin/producer-user
- Users can hold multiple roles simultaneously

Keeping `user_roles` for global roles and using `organization_members` for org-scoped roles provides clean separation. The role service and context are updated to check both sources.

**Alternatives considered**:
- Single `user_roles` table with nullable org_id column: Rejected — mixes scoping semantics, makes RLS complex
- Replace user_roles entirely with a unified membership table: Rejected — admin/moderator have no org scope, would need synthetic "system" org
- Multiple rows in user_roles (one per role per org): Rejected — breaks existing unique index on (user_id) WHERE is_active, overloads the table

### 6. Shows Ownership Migration (user_id → org_id)

**Decision**: Add `org_id` column to `shows` table, populate from a migration that assigns existing shows to the user's default organization, then make `org_id` NOT NULL. Keep `user_id` as `created_by` for audit.

**Rationale**: Shows must belong to organizations per FR-007. The migration script creates a default org for each unique show owner, assigns all their shows to it, and grants them producer-admin. The `user_id` column is renamed to `created_by` to maintain audit trail without confusing ownership semantics.

**Alternatives considered**:
- Drop user_id entirely: Rejected — loses audit trail of who created the show
- Add org_id but keep user_id as owner: Rejected — ambiguous ownership, RLS confusion
- Junction table shows_organizations: Rejected — a show belongs to exactly one org, junction is over-normalized
