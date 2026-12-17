# New User Unable to Create Show Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the PostgreSQL RLS `42501` failure when non-admin / newly registered users create a show (`INSERT ... RETURNING *` on `public.shows`), backfill any historical users missing an active default organization, surface missing `org_id` / `activeOrg` errors cleanly in the service and UI routes, and add Jest + Playwright regression tests.

**Architecture:**
1. Database migration `supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql` updates the `"Show collaborators can view shows"` `SELECT` policy on `public.shows` to short-circuit `created_by = auth.uid()` before calling `public.get_user_show_role(auth.uid(), id)`, and runs an idempotent `DO $$ ... $$` backfill for any `auth.users` row lacking an active `organization_members` row.
2. `showsService.createShow` in `app/services/shows-service.ts` validates `showData.org_id` before calling Supabase.
3. `handleCreateShow` in `app/routes/shows/shows-producing.tsx` and `app/routes/shows/manage/manage-shows.tsx` surfaces an explicit error alert when `activeOrg` is `null` instead of returning silently.
4. Regression coverage is added in `app/services/__tests__/shows-service.test.ts`, `app/routes/shows/__tests__/shows-producing.test.tsx`, `app/routes/shows/manage/__tests__/manage-shows.test.tsx`, and `e2e/new-user-create-show.spec.ts`.

**Tech Stack:** PostgreSQL / Supabase RLS, TypeScript, React 19, React Router 7, React Bootstrap, Jest + React Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-new-user-create-show-design.md`

---

## File Map

| File | Role | Tasks |
| --- | --- | --- |
| `supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql` | Update `"Show collaborators can view shows"` `SELECT` policy on `public.shows` (`created_by = auth.uid() OR ...`) and idempotently backfill users missing an active `organization_members` row | Task 1 |
| `app/services/shows-service.ts` | Guard `if (!showData.org_id)` in `showsService.createShow` and return validation error before calling Supabase | Task 2 |
| `app/services/__tests__/shows-service.test.ts` | Add unit tests for `createShow` RLS `42501` error pass-through and empty/missing `org_id` validation | Task 2 |
| `app/routes/shows/shows-producing.tsx` | Surface explicit error alert when `activeOrg` is `null` in `handleCreateShow` | Task 3 |
| `app/routes/shows/__tests__/shows-producing.test.tsx` | Add unit tests for `!activeOrg` error alert and `showsService.createShow` error alert | Task 3 |
| `app/routes/shows/manage/manage-shows.tsx` | Surface explicit error alert when `activeOrg` is `null` in `handleCreateShow` | Task 4 |
| `app/routes/shows/manage/__tests__/manage-shows.test.tsx` | Add unit tests for `!activeOrg` error alert and `showsService.createShow` error alert | Task 4 |
| `e2e/new-user-create-show.spec.ts` | Playwright E2E regression test for non-admin / newly created user signing in and creating a show on `/shows/producing` | Task 5 |

---

### Task 1: Fix `public.shows` `SELECT` RLS policy and backfill users without an active organization

**Complexity:** `routine`
**Consumes:** Nothing (builds on `supabase/migrations/20261206000000_show_sharing_and_booking_template.sql` and `supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql`)
**Produces:**
- `supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql` with:
  - Updated `"Show collaborators can view shows"` `FOR SELECT` policy on `public.shows` using `created_by = auth.uid() OR public.get_user_show_role(auth.uid(), id) IS NOT NULL`
  - Idempotent `DO $$ ... END $$;` backfill creating a default organization, `'producer-admin'` `organization_members` row, and `'producer'` `user_roles` row (when no active role exists) for any `auth.users` row without an active `organization_members` row

- [ ] **Step 1: Create the migration file**

Create `supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql` with the exact contents:

```sql
-- =====================================================
-- Migration: Fix public.shows SELECT RLS during INSERT ... RETURNING *
-- and backfill any users lacking an active default organization
-- =====================================================

-- 1. Short-circuit created_by = auth.uid() in "Show collaborators can view shows"
--    so INSERT ... RETURNING * evaluates against the in-memory NEW tuple without
--    invoking the VOLATILE get_user_show_role() subquery against public.shows.
DROP POLICY IF EXISTS "Show collaborators can view shows" ON public.shows;
CREATE POLICY "Show collaborators can view shows" ON public.shows
  FOR SELECT USING (
    created_by = auth.uid()
    OR public.get_user_show_role(auth.uid(), id) IS NOT NULL
  );

-- 2. Idempotent backfill for any auth.users lacking an active organization_members row
DO $$
DECLARE
  u RECORD;
  new_org_id UUID;
  org_name TEXT;
BEGIN
  FOR u IN
    SELECT au.id, au.email
    FROM auth.users au
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.organization_members om
      WHERE om.user_id = au.id
        AND om.is_active = true
    )
  LOOP
    org_name := COALESCE(NULLIF(split_part(u.email, '@', 1), ''), 'user') || '''s Organization';

    BEGIN
      INSERT INTO public.organizations (name, description, created_by)
      VALUES (org_name, 'Default organization', u.id)
      RETURNING id INTO new_org_id;
    EXCEPTION WHEN unique_violation THEN
      org_name := org_name || ' ' || LEFT(u.id::TEXT, 8);
      INSERT INTO public.organizations (name, description, created_by)
      VALUES (org_name, 'Default organization', u.id)
      RETURNING id INTO new_org_id;
    END;

    INSERT INTO public.organization_members (org_id, user_id, role, is_active)
    VALUES (new_org_id, u.id, 'producer-admin', true);

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = u.id
        AND ur.is_active = true
    ) THEN
      INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active)
      VALUES (u.id, 'producer', u.id, 'Backfilled producer role for user without active org', true);
    END IF;
  END LOOP;
END $$;
```

- [ ] **Step 2: Verify migration syntax and apply/check against Supabase if available**

Run:
```bash
git status --short supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql
```
If a local or linked Supabase CLI environment is configured, run `npm run db:migrate` (or `npx supabase db push` if linked) and verify `"Show collaborators can view shows"` in `pg_policies` includes `created_by = auth.uid()`. (If no DB is running in the current shell, note that in the verification summary and leave the migration ready for deployment.)

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20261216000000_fix_shows_select_rls_on_insert.sql
git commit -m "fix(db): allow show creator in SELECT RLS policy during INSERT RETURNING"
```

---

### Task 2: Validate `org_id` in `showsService.createShow` with unit tests

**Complexity:** `routine`
**Consumes:** Nothing (pure TypeScript service + Jest unit tests)
**Produces:**
- `showsService.createShow(showData: CreateShowData)` in `app/services/shows-service.ts` returning `{ data: null, error: { message: 'An active organization is required to create a show.' } }` when `!showData.org_id` without calling `supabase.from('shows')`
- Unit tests in `app/services/__tests__/shows-service.test.ts` covering RLS `42501` error pass-through and empty/missing `org_id` validation

- [ ] **Step 1: Write failing unit tests in `app/services/__tests__/shows-service.test.ts`**

Inside `describe('createShow', ...)` in `app/services/__tests__/shows-service.test.ts` (right after the existing `should handle authentication service errors` test around line 259), add:

```ts
      it('should return validation error without calling supabase when org_id is missing or empty', async () => {
        const result = await showsService.createShow({
          title: 'Show Without Org',
          org_id: '',
        });

        expect(result).toEqual({
          data: null,
          error: { message: 'An active organization is required to create a show.' },
        });
        expect(mockFrom).not.toHaveBeenCalled();
      });

      it('should return RLS 42501 error when insert fails row-level security', async () => {
        const rlsError = {
          code: '42501',
          details: null,
          hint: null,
          message: 'new row violates row-level security policy for table "shows"',
        };
        mockSingle.mockResolvedValueOnce({
          data: null,
          error: rlsError,
        });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShow({
          title: 'Blocked Show',
          org_id: 'org-1',
        });

        expect(result).toEqual({
          data: null,
          error: rlsError,
        });
      });
```

- [ ] **Step 2: Run Jest to verify the new validation test fails**

Run:
```bash
npx jest app/services/__tests__/shows-service.test.ts -t "createShow"
```
Expected: `should return validation error without calling supabase when org_id is missing or empty` FAILS because `createShow` currently calls `supabase.from('shows')` with `org_id: ''`.

- [ ] **Step 3: Implement the `org_id` guard in `app/services/shows-service.ts`**

In `app/services/shows-service.ts`, update `createShow` (around line 255):

```ts
  async createShow(showData: CreateShowData): Promise<{ data: Show | null; error: any }> {
    if (!showData.org_id) {
      return {
        data: null,
        error: { message: 'An active organization is required to create a show.' },
      };
    }

    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await supabase
      .from('shows')
      .insert([
        {
          ...showData,
          created_by: user.id,
        }
      ])
      .select()
      .single();

    return { data, error };
  },
```

- [ ] **Step 4: Run Jest to verify all `shows-service.test.ts` tests pass**

Run:
```bash
npx jest app/services/__tests__/shows-service.test.ts
```
Expected: All tests in `app/services/__tests__/shows-service.test.ts` PASS.

- [ ] **Step 5: Commit**

```bash
git add app/services/shows-service.ts app/services/__tests__/shows-service.test.ts
git commit -m "fix(shows): validate org_id in showsService.createShow"
```

---

### Task 3: Surface missing `activeOrg` error in `ShowsProducing` (`shows-producing.tsx`) with unit tests

**Complexity:** `routine`
**Consumes:** `showsService.createShow` contract from Task 2
**Produces:**
- Updated `handleCreateShow` in `app/routes/shows/shows-producing.tsx` setting `setError('No active organization found for your account. Please refresh or contact support.')` and closing the modal when `!activeOrg`
- Unit tests in `app/routes/shows/__tests__/shows-producing.test.tsx` verifying the `!activeOrg` error alert and `showsService.createShow` error alert

- [ ] **Step 1: Write failing unit tests in `app/routes/shows/__tests__/shows-producing.test.tsx`**

In `app/routes/shows/__tests__/shows-producing.test.tsx` (at the end of the `describe('Shows Producing Page', ...)` block), add:

```tsx
  it('displays an error alert when creating a show without an active organization', async () => {
    mockUseOrg.activeOrg = null;
    renderWithRouter();

    fireEvent.click(await screen.findByRole('button', { name: /\+ create new show/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter show title/i), {
      target: { value: 'Orphaned Show' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^create show$/i }));

    expect(
      await screen.findByText('No active organization found for your account. Please refresh or contact support.')
    ).toBeInTheDocument();
    expect(mockShowsService.createShow).not.toHaveBeenCalled();
  });

  it('displays the error message returned by showsService.createShow', async () => {
    mockShowsService.createShow.mockResolvedValueOnce({
      data: null,
      error: { message: 'new row violates row-level security policy for table "shows"' },
    });

    renderWithRouter();

    fireEvent.click(await screen.findByRole('button', { name: /\+ create new show/i }));
    fireEvent.change(screen.getByPlaceholderText(/enter show title/i), {
      target: { value: 'Failing Show' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^create show$/i }));

    expect(
      await screen.findByText('new row violates row-level security policy for table "shows"')
    ).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run Jest to verify the `!activeOrg` test fails**

Run:
```bash
npx jest app/routes/shows/__tests__/shows-producing.test.tsx
```
Expected: `displays an error alert when creating a show without an active organization` FAILS because `handleCreateShow` returns silently when `!activeOrg`.

- [ ] **Step 3: Update `handleCreateShow` in `app/routes/shows/shows-producing.tsx`**

In `app/routes/shows/shows-producing.tsx` (lines 83–86), replace:

```tsx
  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim() || !activeOrg) return;
```

with:

```tsx
  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim()) return;
    if (!activeOrg) {
      setError('No active organization found for your account. Please refresh or contact support.');
      setShowCreateModal(false);
      return;
    }
```

- [ ] **Step 4: Run Jest to verify all `shows-producing.test.tsx` tests pass**

Run:
```bash
npx jest app/routes/shows/__tests__/shows-producing.test.tsx
```
Expected: All tests in `app/routes/shows/__tests__/shows-producing.test.tsx` PASS.

- [ ] **Step 5: Commit**

```bash
git add app/routes/shows/shows-producing.tsx app/routes/shows/__tests__/shows-producing.test.tsx
git commit -m "fix(shows): surface missing activeOrg error in ShowsProducing"
```

---

### Task 4: Surface missing `activeOrg` error in `ManageShow` (`manage-shows.tsx`) with unit tests

**Complexity:** `routine`
**Consumes:** `showsService.createShow` contract from Task 2
**Produces:**
- Updated `handleCreateShow` in `app/routes/shows/manage/manage-shows.tsx` setting `setError('No active organization found for your account. Please refresh or contact support.')` and closing the modal when `!activeOrg`
- Unit tests in `app/routes/shows/manage/__tests__/manage-shows.test.tsx` verifying the `!activeOrg` error alert and `showsService.createShow` error alert

- [ ] **Step 1: Write failing unit tests in `app/routes/shows/manage/__tests__/manage-shows.test.tsx`**

In `app/routes/shows/manage/__tests__/manage-shows.test.tsx`:
1. Update the `~/contexts/org-context` mock (lines 74–82) to use a mutable `mockOrgContext` object (reset in `beforeEach`) so individual tests can set `activeOrg: null`:

```tsx
const mockOrgContext = {
  activeOrg: { id: 'org-1', name: 'Test Comedy Org' } as { id: string; name: string } | null,
  organizations: [{ id: 'org-1', name: 'Test Comedy Org' }],
  isLoading: false,
  setActiveOrg: jest.fn(),
  refreshOrganizations: jest.fn(),
};

jest.mock('~/contexts/org-context', () => ({
  useOrg: () => mockOrgContext,
}));
```

And in `beforeEach` in `manage-shows.test.tsx`, reset:
```tsx
    mockOrgContext.activeOrg = { id: 'org-1', name: 'Test Comedy Org' };
```

2. Add two unit tests in `manage-shows.test.tsx` (after the existing `Create new show` test around line 284):

```tsx
  it('displays an error alert when creating a show without an active organization', async () => {
    const user = userEvent.setup();
    mockOrgContext.activeOrg = null;

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /New Show/i }));
    await user.type(screen.getByLabelText(/Show Title/i), 'Orphaned Show');
    await user.click(screen.getByRole('button', { name: /^Create Show$/i }));

    expect(
      await screen.findByText('No active organization found for your account. Please refresh or contact support.')
    ).toBeInTheDocument();
    expect(mockShows.createShow).not.toHaveBeenCalled();
  });

  it('displays the error message returned by showsService.createShow', async () => {
    const user = userEvent.setup();
    mockShows.createShow.mockResolvedValueOnce({
      data: null,
      error: { message: 'new row violates row-level security policy for table "shows"' },
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /New Show/i }));
    await user.type(screen.getByLabelText(/Show Title/i), 'Failing Show');
    await user.click(screen.getByRole('button', { name: /^Create Show$/i }));

    expect(
      await screen.findByText('new row violates row-level security policy for table "shows"')
    ).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run Jest to verify the `!activeOrg` test fails**

Run:
```bash
npx jest app/routes/shows/manage/__tests__/manage-shows.test.tsx
```
Expected: `displays an error alert when creating a show without an active organization` FAILS because `handleCreateShow` returns silently when `!activeOrg`.

- [ ] **Step 3: Update `handleCreateShow` in `app/routes/shows/manage/manage-shows.tsx`**

In `app/routes/shows/manage/manage-shows.tsx` (lines 1734–1737), replace:

```tsx
  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim() || !activeOrg) return;
```

with:

```tsx
  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim()) return;
    if (!activeOrg) {
      setError('No active organization found for your account. Please refresh or contact support.');
      setShowCreateShowModal(false);
      return;
    }
```

- [ ] **Step 4: Run Jest to verify all `manage-shows.test.tsx` tests pass**

Run:
```bash
npx jest app/routes/shows/manage/__tests__/manage-shows.test.tsx
```
Expected: All tests in `app/routes/shows/manage/__tests__/manage-shows.test.tsx` PASS.

- [ ] **Step 5: Commit**

```bash
git add app/routes/shows/manage/manage-shows.tsx app/routes/shows/manage/__tests__/manage-shows.test.tsx
git commit -m "fix(shows): surface missing activeOrg error in ManageShow"
```

---

### Task 5: Add Playwright E2E regression test for new/non-admin user show creation

**Complexity:** `judgment`
**Consumes:**
- Migration from Task 1 (applied to target Supabase instance)
- `showsService.createShow` from Task 2
- UI routes from Tasks 3–4
**Produces:**
- `e2e/new-user-create-show.spec.ts` verifying that a non-admin (`producer`) / brand-new ephemeral user can sign in via `/login`, open `+ Create New Show` on `/shows/producing`, create a show without RLS errors, see the show card and navigate to `/shows/:id/manage`, and clean up the created show (and ephemeral user when `SUPABASE_SERVICE_ROLE_KEY` is configured) in `afterAll`.

- [ ] **Step 1: Create `e2e/new-user-create-show.spec.ts`**

Write `e2e/new-user-create-show.spec.ts` following the repo's `.env.e2e` conventions (`e2e/role-experience.spec.ts` and `e2e/show-lifecycle.spec.ts`), reading all credentials from environment variables (`SUPABASE_SERVICE_ROLE_KEY` for ephemeral `admin.createUser`, or `E2E_PRODUCER_EMAIL` / `E2E_PRODUCER_PASSWORD` falling back to `E2E_TEST_EMAIL` / `E2E_TEST_PASSWORD`; never hardcoded):

```ts
import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const fallbackEmail = process.env.E2E_PRODUCER_EMAIL || process.env.E2E_TEST_EMAIL || '';
const fallbackPassword = process.env.E2E_PRODUCER_PASSWORD || process.env.E2E_TEST_PASSWORD || '';

const adminClient =
  supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i })).toBeVisible({
    timeout: 15000,
  });

  await page.getByPlaceholder(/enter email/i).fill(email);
  await page.getByPlaceholder(/enter password/i).fill(password);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL(/\/(shows|schedule|contacts|profile)/, { timeout: 15000 });
}

test.describe('New / Non-Admin User Create Show', () => {
  test.describe.configure({ mode: 'serial' });

  const suffix = Date.now();
  const showTitle = `E2E New User Show ${suffix}`;
  let testEmail = fallbackEmail;
  let testPassword = fallbackPassword;
  let ephemeralUserId: string | null = null;

  test.beforeAll(async () => {
    if (adminClient) {
      testEmail = `e2e-new-user-${suffix}@example.com`;
      testPassword = `E2ePass!${suffix}`;
      const { data, error } = await adminClient.auth.admin.createUser({
        email: testEmail,
        password: testPassword,
        email_confirm: true,
      });
      if (error || !data.user) {
        throw new Error(`Failed to create ephemeral user: ${error?.message || 'unknown error'}`);
      }
      ephemeralUserId = data.user.id;
    }
  });

  test.afterAll(async () => {
    try {
      if (adminClient) {
        await adminClient.from('shows').delete().eq('title', showTitle);
        if (ephemeralUserId) {
          await adminClient.from('organization_members').delete().eq('user_id', ephemeralUserId);
          await adminClient.from('organizations').delete().eq('created_by', ephemeralUserId);
          await adminClient.from('user_roles').delete().eq('user_id', ephemeralUserId);
          await adminClient.auth.admin.deleteUser(ephemeralUserId);
        }
      } else if (supabaseUrl && supabaseAnonKey && testEmail && testPassword) {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: testEmail,
          password: testPassword,
        });
        if (!authError) {
          await supabase.from('shows').delete().eq('title', showTitle);
          await supabase.auth.signOut();
        }
      }
    } catch {
      // Best-effort cleanup
    }
  });

  test('allows a non-admin / newly signed-up user to create a show on /shows/producing', async ({
    page,
  }) => {
    test.skip(
      !testEmail || !testPassword,
      'Requires SUPABASE_SERVICE_ROLE_KEY or E2E_PRODUCER_EMAIL/E2E_TEST_EMAIL in .env.e2e'
    );

    await login(page, testEmail, testPassword);

    await page.goto('/shows/producing');
    await expect(page.getByRole('button', { name: /\+ create new show/i })).toBeVisible({
      timeout: 10000,
    });

    await page.getByRole('button', { name: /\+ create new show/i }).click();
    await page.getByPlaceholder(/enter show title/i).fill(showTitle);
    await page.getByRole('button', { name: /^create show$/i }).click();

    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
    await page.getByText(showTitle).click();
    await page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 });
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
  });
});
```

- [ ] **Step 2: Run full Jest suite, TypeScript check, and Playwright E2E spec**

Run:
```bash
npm run typecheck
npm test
npx playwright test e2e/new-user-create-show.spec.ts
```
Expected:
- `npm run typecheck` exits `0`.
- `npm test` passes all unit tests.
- `npx playwright test e2e/new-user-create-show.spec.ts` passes (requires `.env.e2e` and Task 1 migration applied to the target Supabase instance).

- [ ] **Step 3: Commit**

```bash
git add e2e/new-user-create-show.spec.ts
git commit -m "test(e2e): add regression test for new user creating a show"
```
