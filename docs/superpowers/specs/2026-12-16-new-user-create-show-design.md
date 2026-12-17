# New User Unable to Create Show — Design Specification

**Date:** 2026-12-16  
**Status:** Draft (Automated Feature Factory)

---

## 1. Intent and the Why

Newly registered users cannot create a new show. When a new user signs in, navigates to `/shows/producing` (or `/shows/:showId/manage`), and submits the **Create New Show** modal, show creation fails with a PostgreSQL row-level security (RLS) error:

```json
{
  "code": "42501",
  "details": null,
  "hint": null,
  "message": "new row violates row-level security policy for table \"shows\""
}
```

### Live Reproduction & Root Cause Analysis

Reproduced against the configured Supabase instance (`https://nuimrguzlsphgbudocvf.supabase.co`) using the test user (`vegire5058@blogwoman.com`, `id = b31eb615-8591-48cc-82f7-5186309fbcda`, `created_at = 2026-12-17T03:30:30Z`):

1. **User provisioning is intact:**
   - The signup trigger `public.assign_default_role()` (updated in `supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql`) successfully created:
     - `public.organizations`: `ba6eae0a-a943-496e-aab6-cefa143beb02` (`"vegire5058's Organization"`, `is_archived: false`).
     - `public.organization_members`: `role = 'producer-admin'`, `is_active = true`.
     - `public.user_roles`: `role = 'producer'`, `is_active = true`.
   - `get_user_org_ids()` returns `['ba6eae0a-a943-496e-aab6-cefa143beb02']` and `get_user_role(uid)` returns `'producer'`.
2. **Why `createShow` fails:**
   - `showsService.createShow()` in `app/services/shows-service.ts` executes:
     ```ts
     await supabase
       .from('shows')
       .insert([{ ...showData, created_by: user.id }])
       .select()
       .single();
     ```
   - PostgREST compiles `.insert([...]).select().single()` into `INSERT INTO public.shows (...) VALUES (...) RETURNING *`.
   - In PostgreSQL, `INSERT ... RETURNING *` enforces **both** the `INSERT` `WITH CHECK` policy and the `SELECT` `USING` policies on the newly inserted row.
   - The `INSERT` policy (`"Org members can insert shows"`: `org_id = ANY(public.get_user_org_ids()) AND created_by = auth.uid()`) **passes**. (Confirmed: calling `.insert([...])` *without* `.select()` returns HTTP `201 Created`, and a subsequent `select('*')` returns the row.)
   - However, migration `supabase/migrations/20261206000000_show_sharing_and_booking_template.sql` replaced `"Org members can view shows"` with `"Show collaborators can view shows"`:
     ```sql
     CREATE POLICY "Show collaborators can view shows" ON public.shows
       FOR SELECT USING (
         public.get_user_show_role(auth.uid(), id) IS NOT NULL
       );
     ```
   - `public.get_user_show_role(user_uuid, target_show_id)` is a `PL/pgSQL` `SECURITY DEFINER` function (default `VOLATILE`) that checks ownership via `SELECT 1 FROM public.shows WHERE id = target_show_id AND created_by = user_uuid`.
   - During `INSERT ... RETURNING *`, the newly inserted tuple in `public.shows` is not yet visible to a `VOLATILE` PL/pgSQL subquery against `public.shows` in the same statement. As a result, `get_user_show_role(auth.uid(), id)` returns `NULL`, `"Show collaborators can view shows"` evaluates to `FALSE`, and PostgreSQL rejects the statement with `42501`.
3. **Why existing admin users were unaffected:**
   - The separate `"Admins can view all shows"` `SELECT` policy (`public.get_user_role(auth.uid()) = 'admin'`) evaluates to `TRUE` for `admin` users without calling `get_user_show_role`. Non-admin users (including all newly registered users, who receive `'producer'`) fail `"Admins can view all shows"` and then fail `"Show collaborators can view shows"`.

Additionally, historical users who registered before `20260321010000_default_org_on_signup.sql` (when `assign_default_role()` assigned `'performer'` without creating an organization) may have no active `organization_members` row. In `shows-producing.tsx` and `manage-shows.tsx`, `handleCreateShow` currently returns silently (`if (!newShowTitle.trim() || !activeOrg) return;`) when `activeOrg` is `null`.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Fix `INSERT ... RETURNING *` on `public.shows` for non-admin users:** Ensure any authenticated org member who passes `"Org members can insert shows"` also passes `SELECT` RLS on their newly created show during `INSERT ... RETURNING *`.
- **Preserve per-show collaboration RLS:** Keep `"Show collaborators can view shows"` scoped to the show creator (`created_by = auth.uid()`), explicit `show_shares` collaborators, and global `admin`s — do not re-open `SELECT` to all org members.
- **Unstick any historical users missing a default org:** Provide an idempotent SQL backfill in the migration for any `auth.users` row lacking an active `organization_members` row (and active `user_roles` row).
- **Defensive client-side handling:** Ensure `showsService.createShow` validates `org_id` and that `shows-producing.tsx` / `manage-shows.tsx` surface a clear error message instead of silently returning if `activeOrg` is unavailable.
- **Regression coverage:** Add Jest unit tests for `showsService.createShow` and route handlers, plus a Playwright E2E test in `e2e/` verifying that a non-admin (`producer`) / newly signed-up user can sign in and create a show.

### Non-Goals
- Changing `show_instances`, `show_instance_performers`, `performer_contact_log`, or `show_shares` RLS policies (they reference an already-committed `show_id` in `public.shows`, so `get_user_show_role` sees the parent `shows` row).
- Changing the `assign_default_role()` signup trigger (it already creates the default organization, `producer-admin` membership, and `'producer'` `user_roles` row).
- Changing the UI layout or fields of the Create Show modal.

### Anti-Goals
- **Splitting `.insert()` and `.select()` into two queries in `showsService.createShow`:** Leaves the underlying `SELECT` RLS bug intact for any `INSERT ... RETURNING *` caller and introduces non-atomic two-step writes.
- **Reverting `shows` `SELECT` RLS to org-wide visibility:** Would undo the per-show sharing security model from `20261206000000_show_sharing_and_booking_template.sql`.
- **Hardcoding test user credentials in source code or tests:** E2E tests must read credentials from environment variables (`.env.e2e` / `process.env`).

---

## 3. Constraints

1. **Stack:** React Router 7, React 19, TypeScript, React Bootstrap, Supabase (`@supabase/supabase-js` v2, PostgreSQL RLS).
2. **Data Model & RLS:**
   - `public.shows` requires `org_id UUID NOT NULL` and `created_by UUID NOT NULL`.
   - `INSERT` policy `"Org members can insert shows"` checks `org_id = ANY(public.get_user_org_ids()) AND created_by = auth.uid()`.
   - `SELECT` policies on `public.shows` are `"Admins can view all shows"` and `"Show collaborators can view shows"`.
3. **Database Conventions:**
   - Migrations live in `supabase/migrations/` with timestamp prefixes (`YYYYMMDDHHMMSS_<name>.sql`) and matching numbered scripts in `sql/` if applicable (note: recent migrations since `20261205` live in `supabase/migrations/`).
   - Use PostgreSQL `TEXT` instead of `VARCHAR`.
4. **Testing Conventions:**
   - Jest unit tests are co-located in `__tests__/` directories (`app/services/__tests__/shows-service.test.ts`, `app/routes/shows/__tests__/shows-producing.test.tsx`, `app/routes/shows/manage/__tests__/manage-shows.test.tsx`).
   - Playwright E2E tests live in `e2e/` and load `.env.e2e`.

---

## 4. Approaches

### Option A — Short-Circuit `created_by = auth.uid()` in `shows` `SELECT` RLS Policy + Idempotent Backfill (Chosen)
- **How it works:**
  - Create a new migration `supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql` that:
    1. Replaces `"Show collaborators can view shows"` on `public.shows`:
       ```sql
       DROP POLICY IF EXISTS "Show collaborators can view shows" ON public.shows;
       CREATE POLICY "Show collaborators can view shows" ON public.shows
         FOR SELECT USING (
           created_by = auth.uid()
           OR public.get_user_show_role(auth.uid(), id) IS NOT NULL
         );
       ```
    2. Runs an idempotent backfill for any `auth.users` lacking an active `organization_members` row: creates a default organization (`<email_local_part>'s Organization`, with collision fallback using `LEFT(u.id::TEXT, 8)`), inserts `organization_members` (`role = 'producer-admin'`), and inserts `user_roles` (`role = 'producer'`) if no active role exists.
  - Add defensive `org_id` validation in `showsService.createShow` and an explicit error alert in `shows-producing.tsx` and `manage-shows.tsx` if `!activeOrg`.
- **Pros:**
  - Evaluates `created_by = auth.uid()` directly against the in-memory `NEW` tuple during `INSERT ... RETURNING *` with zero subquery overhead.
  - Preserves per-show collaboration RLS (`show_shares`) and keeps `showsService.createShow` atomic.
  - Also resolves any stuck historical users without an organization.
- **Cons:**
  - Requires applying the new Supabase migration to the target database(s).

### Option B — Wrap Show Creation in a `SECURITY DEFINER` RPC (`create_show`)
- **How it works:** Replace `.from('shows').insert(...).select().single()` in `showsService.createShow` with `supabase.rpc('create_show', { ... })` that inserts and returns the `shows` row bypassing RLS.
- **Pros:** Works around `INSERT ... RETURNING *` visibility.
- **Cons:** Bypasses RLS instead of fixing the broken policy, duplicates `Org members can insert shows` authorization logic inside PL/pgSQL, and diverges from the standard PostgREST CRUD pattern used across `shows-service.ts`.

### Option C — Split `showsService.createShow` into `.insert()` (no `.select()`) Followed by `.select()`
- **How it works:** Generate `id` client-side (or omit `.select()`), insert without `RETURNING *`, then query `shows` by `id`.
- **Pros:** No SQL migration required for the insert itself.
- **Cons:** Non-atomic (two round-trips), leaves `public.shows` `INSERT ... RETURNING *` broken for any direct client or future caller, and does not backfill stuck users.

---

## 5. Design Details

### 5.1 Database Migration (`supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql`)
1. **Update `SELECT` policy on `public.shows`:**
   ```sql
   DROP POLICY IF EXISTS "Show collaborators can view shows" ON public.shows;
   CREATE POLICY "Show collaborators can view shows" ON public.shows
     FOR SELECT USING (
       created_by = auth.uid()
       OR public.get_user_show_role(auth.uid(), id) IS NOT NULL
     );
   ```
   - When `INSERT ... RETURNING *` runs, PostgreSQL evaluates `created_by = auth.uid()` directly against the new row without invoking `get_user_show_role` on `public.shows`.
   - For existing shows, `created_by = auth.uid()` is equivalent to the first branch of `get_user_show_role` (creator is `'owner'`), and shared collaborators still pass via `get_user_show_role(auth.uid(), id) IS NOT NULL`.
2. **Idempotent Backfill for Users Without an Active Organization:**
   - Loop over `auth.users u` where `NOT EXISTS (SELECT 1 FROM public.organization_members om WHERE om.user_id = u.id AND om.is_active = true)`.
   - Insert a default organization into `public.organizations` (handling `unique_violation` on `name` by appending `' ' || LEFT(u.id::TEXT, 8)`), insert `'producer-admin'` into `public.organization_members`, and if no active `public.user_roles` row exists for `u.id`, insert `'producer'`.

### 5.2 Service Layer (`app/services/shows-service.ts`)
- In `showsService.createShow(showData: CreateShowData)`:
  - Guard `if (!showData.org_id)` and return `{ data: null, error: { message: 'An active organization is required to create a show.' } }` before calling Supabase.
  - Keep `.from('shows').insert([{ ...showData, created_by: user.id }]).select().single()`.

### 5.3 UI Routes (`app/routes/shows/shows-producing.tsx` and `app/routes/shows/manage/manage-shows.tsx`)
- In `handleCreateShow` in both routes:
  - Keep `if (!newShowTitle.trim()) return;`.
  - If `!activeOrg`, set `setError('No active organization found for your account. Please refresh or contact support.')` (and close or show the error in the modal/page alert) instead of returning silently.
  - Existing `if (error || !data)` handling continues to surface `error.message` on failure.

---

## 6. Testing Strategy

### 6.1 Jest Unit Tests
- **`app/services/__tests__/shows-service.test.ts`:**
  - Verify `createShow` returns `{ data, error: null }` when `.insert([...]).select().single()` succeeds with `org_id` and `created_by`.
  - Verify `createShow` returns `{ data: null, error }` when Supabase returns an RLS error (`code: '42501'`).
  - Verify `createShow` returns a validation error without calling `supabase.from('shows')` when `org_id` is empty/missing.
- **`app/routes/shows/__tests__/shows-producing.test.tsx` & `app/routes/shows/manage/__tests__/manage-shows.test.tsx`:**
  - Verify `handleCreateShow` displays an error alert when `activeOrg` is `null`.
  - Verify `handleCreateShow` displays the error message returned by `showsService.createShow`.

### 6.2 Playwright E2E Tests (`e2e/`)
- **New spec `e2e/new-user-create-show.spec.ts`:**
  - Signs in as a non-admin (`producer`) user using `E2E_PRODUCER_EMAIL` / `E2E_PRODUCER_PASSWORD` (falling back to `E2E_TEST_EMAIL` / `E2E_TEST_PASSWORD` from `.env.e2e`; never hardcoded).
  - If `SUPABASE_SERVICE_ROLE_KEY` is provided in `.env.e2e`, creates a fresh ephemeral user via `supabase.auth.admin.createUser({ email, password, email_confirm: true })`, signs in as that brand-new user through `/login`, creates a show via `/shows/producing`, verifies navigation/visibility of the created show, and deletes the ephemeral show + user in `afterAll`.
  - When `SUPABASE_SERVICE_ROLE_KEY` is not provided, runs the same sign-in + create-show flow against the configured non-admin producer credentials and deletes the created show in `afterAll`.

---

## 7. Calls Made

- **Call: Fix `"Show collaborators can view shows"` `SELECT` RLS policy with `created_by = auth.uid() OR ...` instead of splitting `.insert()`/`.select()` or adding an RPC** — Fixes the PostgreSQL `INSERT ... RETURNING *` visibility bug at the root cause, keeps `showsService.createShow` atomic, and preserves per-show sharing RLS.
- **Call: Include an idempotent backfill for `auth.users` lacking an active `organization_members` row in the same migration** — Ensures any historical users who signed up before `20260321010000_default_org_on_signup.sql` are also unstuck without needing a separate migration.
- **Call: Add explicit `!activeOrg` / `!org_id` error surfacing in `showsService.createShow`, `shows-producing.tsx`, and `manage-shows.tsx`** — Prevents silent no-op failures if an account ever lacks an active organization.
- **Call: Support both ephemeral `admin.createUser` (when `SUPABASE_SERVICE_ROLE_KEY` is set) and env-var producer credentials in `e2e/new-user-create-show.spec.ts`** — Allows testing a true brand-new signup when service-role access is available while still running cleanly in standard `.env.e2e` environments without committing credentials.
