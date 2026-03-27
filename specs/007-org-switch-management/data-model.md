# Data Model: Organization Switching & Management

**Feature**: 007-org-switch-management  
**Date**: 2026-03-27

---

## Existing Entities (No Schema Changes)

### Organization

Already defined in `sql/13_organizations.sql`. No schema changes required.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `name` | `text` NOT NULL | |
| `description` | `text` | nullable |
| `is_archived` | `boolean` | default false |
| `created_by` | `uuid` FK → `auth.users` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**TypeScript type**: `Organization` in `app/types/org-types.ts` — no changes needed.

---

### OrganizationMember

Already defined. No schema changes required.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `org_id` | `uuid` FK → `organizations` | |
| `user_id` | `uuid` FK → `auth.users` | |
| `role` | `text` CHECK (`producer-admin`, `producer-user`) | |
| `is_active` | `boolean` | soft-delete pattern |
| `joined_at` | `timestamptz` | |
| `invited_by` | `uuid` FK → `auth.users` | nullable |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Validation rules**:
- `role` is constrained to `'producer-admin'` or `'producer-user'`
- `is_active = false` means removed (not visible on management page)
- At least one `producer-admin` per org (enforced by `check_last_admin_constraint` DB trigger)

**TypeScript type**: `OrganizationMember` in `app/types/org-types.ts` — no changes needed.

---

### OrgInvitation

Already defined in `sql/13_organizations.sql`. No schema changes required.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `org_id` | `uuid` FK → `organizations` | |
| `invited_by` | `uuid` FK → `auth.users` | |
| `invited_email` | `text` NOT NULL | |
| `role` | `text` CHECK (`producer-admin`, `producer-user`) | |
| `token` | `uuid` NOT NULL UNIQUE | generated as `gen_random_uuid()` |
| `status` | `text` CHECK (`pending`, `accepted`, `revoked`, `expired`) | |
| `expires_at` | `timestamptz` | 7 days from creation |
| `accepted_at` | `timestamptz` | nullable |
| `created_at` | `timestamptz` | |

**Validation rules**:
- `token` is unique — prevents duplicate active invitations for the same email in the same org
- `expires_at = now() + interval '7 days'` (set at insert time by `inviteMember()`; reset by `resendInvitation()` which also regenerates the token UUID to invalidate the previously sent link)
- `status = 'pending'` is the initial state; transitions: `pending → accepted`, `pending → revoked`, `pending → expired`
- **Uniqueness constraint**: one active (`status = 'pending'`) invitation per `(org_id, invited_email)` pair must be enforced at the application layer (service method checks before inserting)

**TypeScript type**: `OrgInvitation` in `app/types/org-types.ts` — no changes needed.

---

### UserPreference

Already defined in `sql/13_organizations.sql`. No schema changes required. **Currently unused by the application** — `OrgContext` uses `localStorage` instead. This feature migrates the app to use this table.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `user_id` | `uuid` FK → `auth.users` UNIQUE | |
| `active_org_id` | `uuid` FK → `organizations` ON DELETE SET NULL | nullable |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

**Behaviour**:
- Row is created lazily on first explicit org switch by the user (not on signup or auto-default)  
- `active_org_id` auto-nullifies if the referenced org is deleted (DB cascade)
- RLS: users may only read/write their own row (`user_id = auth.uid()`)

**TypeScript type**: `UserPreference` in `app/types/org-types.ts` — no changes needed.

---

## New Database Object

### `get_user_id_by_email(email TEXT) RETURNS uuid`

A new PostgreSQL function to check whether a given email address has an existing user account. Required for FR-011/FR-012 to branch between "add directly" and "invite via email".

**Migration file**: `sql/17_get_user_id_by_email.sql`

```sql
-- Returns the auth.users UUID for the given email, or NULL if not found.
-- SECURITY DEFINER allows querying auth.users without the service role key.
CREATE OR REPLACE FUNCTION public.get_user_id_by_email(lookup_email TEXT)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM auth.users WHERE email = lookup_email LIMIT 1;
$$;

-- Restrict execution to authenticated users only
REVOKE ALL ON FUNCTION public.get_user_id_by_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_id_by_email(TEXT) TO authenticated;
```

**Usage**: Called via Supabase RPC: `supabase.rpc('get_user_id_by_email', { lookup_email: email })`. Returns `string | null`.

**Security**: `SECURITY DEFINER` + `SET search_path = public` prevents search path injection. Access is restricted to the `authenticated` role only (not `anon`), consistent with existing producer-admin-only actions.

---

## State Transitions

### OrgInvitation Status

```
[CREATED]
    │
    ▼
 pending ──────────────────────► accepted  (token clicked, account created/linked)
    │
    ├──── expires_at reached ──► expired   (passive, checked on read)
    │
    └──── admin revokes ───────► revoked   (explicit action in manage-invite prompt)
```

**Notes**:
- `expired` status is set lazily when the invitation is read and `expires_at < now()`. No background job is required.
- A `revoked` invitation frees the `(org_id, invited_email)` uniqueness slot for a new invitation.

### Active Organization Selection (UserPreference)

```
Auth success → fetch orgs + fetch user_preferences (parallel)
    │
    ├── user_preferences.active_org_id exists AND org is in fetched org list
    │       └──► use stored org as active
    │
    └── no preference OR stored org not in list
            └──► use orgs[0] as default (without writing to DB)
                     │
                     └── user explicitly selects different org
                             └──► update local state + upsert user_preferences (fire-and-forget)
```

---

## Service Layer Additions

### `OrgService` — New / Modified Methods

| Method | Change | Purpose |
|--------|--------|---------|
| `getUserPreferences()` | **NEW** | Returns `UserPreference \| null` for current user |
| `upsertUserPreferences(activeOrgId)` | **NEW** | Upserts `active_org_id` on `user_id` conflict |
| `getUserIdByEmail(email)` | **NEW** | Calls `get_user_id_by_email` RPC; returns `string \| null` |
| `inviteMember(data)` | **MODIFY** | Add duplicate-pending-invite check before insert; check `(org_id, invited_email)` for existing `status = 'pending'` row |
| `addExistingMember(orgId, userId, invitedBy)` | **NEW** | Inserts directly into `organization_members` when email resolves to existing user |
| `revokeInvitation(invitationId)` | Already exists | Sets status to `'revoked'` |
| `resendInvitation(invitationId)` | **NEW** | Generates a new `gen_random_uuid()` token UUID (invalidating the old email link), extends `expires_at` by 7 days from now, resets `status` to `'pending'`, updates the row, and returns the updated invitation with the new token so the caller can construct the new email link |

### `OrgContext` — Changes

| Change | Details |
|--------|---------|
| Remove `localStorage` | Remove `STORAGE_KEY` constant and all `localStorage.getItem/setItem` calls |
| Parallel load on auth | Replace sequential org load with `Promise.all([getUserOrganizations(), getUserPreferences()])` |
| Lazy upsert on switch | `setActiveOrg` updates local state synchronously, fires `upsertUserPreferences` without `await` |
