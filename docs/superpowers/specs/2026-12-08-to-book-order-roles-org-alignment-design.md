# To Book Ordering, Default Producer Role, User/Org Role Alignment, and Role Regression Tests — Design Specification

**Date:** 2026-12-08  
**Status:** Draft (Automated Feature Factory)

---

## 1. Intent and the Why

This specification addresses five interrelated feature requests and an end-to-end permissions/alignment audit across Showrunner:

1. **Arrangeable "To Book" list:** Producers use the "To Book" drawer in `/shows/:showId/manage` as a prioritized shortlist of performers to book. Currently, `show_to_book_performers` has a `position` column, but `ToBookDrawer` only supports adding, removing, and dragging items *out* onto show date columns—users cannot reorder items within the list.
2. **Default role `producer` at sign-up:** Currently, `assign_default_role()` (`20260321010000_default_org_on_signup.sql`) creates a default organization and `producer-admin` membership in `organization_members` without inserting a row into `user_roles`. Because `RoleContext` and `get_admin_users()` fall back to `'performer'` when `user_roles` has no row, newly signed-up users appear as `Performer` in the navbar/Admin UI and fail `PERMISSIONS.SHOW_CREATE` / `PERMISSIONS.SHOW_MANAGE_OWN` checks.
3. **Fix `stocklett@gmail.com` (and any admin) unable to assign `producer` role in User Management:** Three layered bugs block assigning `producer` in `/admin/users`:
   - `app/routes/admin/users.tsx` hardcodes `const roles: Role[] = ['admin', 'moderator', 'performer']`, omitting `'producer'`.
   - `20260320020000_migrate_producers_to_orgs.sql` removed `'producer'` from `user_roles_role_check`, `user_roles_check`, and `role_audit_log_new_role_check`.
   - `app/services/role-service.ts` (`getUserRoles`) and `app/types/org-types.ts` (`GlobalRole`) filter out `'producer'`.
4. **Role-based UI restriction regression tests:** Existing Jest and Playwright tests do not systematically validate UI restrictions for every role (`admin`, `moderator`, `producer`, `performer`, plus org roles `producer-admin` and `producer-user`, and unauthenticated users). In fact, `e2e/role-experience.spec.ts` currently asserts the broken `'Performer'` badge for producer-only users.
5. **Org & User Management Alignment Audit:** Auditing UI, client helpers, RLS policies, and RPCs revealed several critical alignment and security gaps:
   - **No UI navigation to org management:** `/org/:orgId/settings` and `/org/:orgId/members` exist in `app/routes.ts` but have no links in `NavBar` or `OrgSwitcher`.
   - **Dead admin links in `NavBar`:** `NavBar` renders links to `/admin/shows` and `/admin/performers`, which do not exist in `app/routes.ts` and 404.
   - **Unprotected org routes & incomplete `OrgMembers` UI:** `OrgSettings` and `OrgMembers` lack `ProtectedRoute` and role checks (`producer-admin` or global `admin`); `OrgMembers` renders raw `user_id` UUIDs instead of emails and exposes none of `orgService`'s invite/role-change/remove actions.
   - **Permissive `organization_members` INSERT RLS:** `"Creator can insert initial membership"` (`WITH CHECK (user_id = auth.uid())`) allows any authenticated user to insert themselves into *any* organization.
   - **Overly broad `org_invitations` SELECT RLS:** `"Users can view invitations by token"` (`USING (auth.uid() IS NOT NULL)`) exposes all pending invitations across all orgs to any authenticated user.
   - **Inconsistent role fallbacks & `assignRole()` error handling:** `get_user_role()` SQL defaults to `'producer'`, `get_admin_users()` defaults to `'performer'`, `RoleService.getUserRole()` defaults to `'producer'`, and `RoleContext` defaults to `'performer'`. `RoleService.assignRole()` ignores errors on deactivating prior `user_roles` rows.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **To Book Reordering:** Users with edit access (`owner`, `admin`, `editor` on the show) can reorder items in `ToBookDrawer` via drag-and-drop, Move Up/Down buttons, and `Alt+ArrowUp`/`Alt+ArrowDown`, persisted to `show_to_book_performers.position` with optimistic UI and rollback on error.
- **Default `producer` Role on Sign-Up:** Newly registered users receive both an active `'producer'` row in `public.user_roles` and a default organization with `'producer-admin'` membership in `public.organization_members`. Existing org-member users without an active `user_roles` row are backfilled to `'producer'`.
- **Admin Assignable `producer` Role:** Admins (including `stocklett@gmail.com`) can filter by and assign `'producer'` in `/admin/users`, backed by updated DB constraints, `RoleService`, `RoleContext`, and an atomic `admin_assign_user_role` RPC (which also ensures a user promoted to `'producer'` has a default org if they have none).
- **100% Org & User Management Alignment:**
  - Clear, consistent ownership model:
    - **Who manages users (global roles)?** Only global `admin` (`PERMISSIONS.USER_MANAGEMENT`, `/admin/users`, `admin_assign_user_role`, `get_admin_users`). Moderators, producers, and performers cannot manage users.
    - **Who manages orgs (settings, archive, members, invitations)?** `producer-admin` of that specific org AND global `admin`. `producer-user` can view org members (read-only) and shows within the org, but cannot edit/archive org settings or invite/remove/change member roles.
  - Fix `NavBar` (remove dead `/admin/shows` and `/admin/performers` links; add Org Settings / Org Members links for `activeOrg`), `OrgSettings`, `OrgMembers`, `RoleContext` (`hasPermission` & derived `role`), and RLS/RPCs.
- **Comprehensive Regression Tests:** Full Jest unit/integration matrix and Playwright E2E suite validating UI restrictions for every role.

### Non-Goals
- Multi-select or bulk role assignment in `/admin/users`.
- Per-org custom role creation beyond `producer-admin` and `producer-user`.
- Email delivery integration for org invitations (invitations continue to generate shareable `/invite/:token` links).
- Re-introducing `/admin/shows` or `/admin/performers` routes (they were intentionally removed; `NavBar` should simply stop linking to them).

### Anti-Goals
- **Breaking multi-org isolation:** Restoring `'producer'` as a `GlobalRole` must *not* grant cross-org access to other producers' shows; show visibility remains governed by `get_user_show_role()` and `organization_members`.
- **Permissive client-only guards:** Never rely solely on hiding UI buttons; every mutation and read must be enforced by Postgres RLS / `SECURITY DEFINER` RPCs.
- **Blocking `ToBookDrawer` interactions:** Reordering inside `ToBookDrawer` must not break dragging a "To Book" card onto a `ScheduleSheet` date column.

---

## 3. Constraints

1. **Stack:** React Router 7, React 19, TypeScript, Bootstrap 5 + React Bootstrap, custom CSS (`app/app.css`), Supabase (Postgres + RLS + RPCs).
2. **Database (`CLAUDE.md`):**
   - Use PostgreSQL `TEXT` instead of `VARCHAR` for new/updated definitions where applicable.
   - Sequential migration in `supabase/migrations/` after `20261206010000_show_call_time_address_and_to_book.sql`.
   - Use `SECURITY DEFINER` functions with `SET search_path = public` to avoid recursive RLS and cross-schema `auth.users` PostgREST errors.
3. **Code Conventions (`CLAUDE.md`):**
   - Kebab-case file names, PascalCase component names, no barrel `index.ts` files.
   - `react-icons` only (no raw emoji characters in new/modified UI).
   - Co-located Jest tests in `__tests__/`; Playwright E2E tests in `e2e/`.
4. **Backward Compatibility:**
   - Existing show sharing (`show_shares`: `owner`, `admin`, `editor`, `viewer`) and `Performer` / `Admin` / `Moderator` flows must continue to work seamlessly.

---

## 4. Approaches

### 4.1 Role Model Alignment (Global `producer` + Org Memberships)
- **Option A — Dual-Layer Alignment: Restore `'producer'` in `user_roles` & `GlobalRole` while keeping `organization_members` for org/show scoping (Chosen):**
  - *How it works:* `user_roles` allows `('admin', 'moderator', 'producer', 'performer')`. Sign-up trigger inserts `'producer'` into `user_roles` AND creates the user's default org + `'producer-admin'` in `organization_members`. `admin_assign_user_role` updates `user_roles` and auto-provisions a default org if promoting a org-less user to `'producer'`. `RoleContext` computes `isProducer = globalRoles.includes('producer') || orgMemberships.length > 0` and checks permissions across all active roles.
  - *Pros:* Directly satisfies both "default role at sign up should be `producer`" and "admin can assign `producer` in User Management", while preserving multi-org collaboration and `shows.org_id`.
  - *Cons:* Requires keeping `user_roles` and `organization_members` in sync when promoting a `performer` to `producer` (handled cleanly inside `admin_assign_user_role`).
- **Option B — Keep `'producer'` out of `user_roles` and derive it from `organization_members`:**
  - *Cons:* Cannot assign `'producer'` in `/admin/users` without special-casing `user_roles` queries, and `get_admin_users()` continues to show `'performer'` for producers.
- **Option C — Remove `organization_members` and use only `user_roles`:**
  - *Cons:* Breaks multi-org support, `shows.org_id`, and `org_invitations`.

### 4.2 "To Book" Reordering
- **Option A — HTML5 Drag-and-Drop + Move Up/Down Buttons + `Alt+ArrowUp/Down` with `reorderToBookPerformers` (Chosen):**
  - *Pros:* Matches `LineupSlotCell` / `ScheduleSheet` ergonomics and accessibility, works on keyboard/mobile/touch as well as desktop mouse, and reuses `applyOptimisticMutation` + parallel row update pattern from `reorderShowInstancePerformers`.
  - *Cons:* Two drag targets exist when dragging a `.to-book-card` (another `.to-book-card` vs a `ScheduleSheet` date column); solved cleanly by stopping propagation on `.to-book-card` drop handlers and checking `dragPayload.type === 'to_book'`.
- **Option B — Move Up/Down buttons only:**
  - *Cons:* Slower UX for longer lists and inconsistent with the rest of the spreadsheet planner.
- **Option C — New Postgres RPC `reorder_to_book_performers`:**
  - *Cons:* Unnecessary SQL surface for small lists; parallel updates under existing `show_to_book_performers` UPDATE RLS policy are simpler and match `reorderShowInstancePerformers`.

### 4.3 Org & User Management Security & UI Alignment
- **Option A — Full-Stack Hardening + Complete Org Management UI (Chosen):**
  - *How it works:* Fix `organization_members` and `org_invitations` RLS holes, add `get_org_members_with_users` and `admin_assign_user_role` RPCs, add `ProtectedRoute` + role checks to `OrgSettings` and `OrgMembers`, wire invite/role-change/remove UI in `OrgMembers`, add org links to `NavBar`, and remove dead `/admin/shows` & `/admin/performers` links.
  - *Pros:* Eliminates privilege-escalation RLS bugs, makes org management actually usable end-to-end, and aligns client, UI, and DB.
- **Option B — Patch only `/admin/users` dropdown and `user_roles` constraint:**
  - *Cons:* Leaves `organization_members` INSERT privilege escalation open, leaves `RoleContext` broken for producers, leaves `OrgMembers` showing raw UUIDs with no actions, and leaves dead links in `NavBar`.

---

## 5. Design

### 5.1 Database Migration (`supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql`)

1. **Restore `'producer'` in `user_roles` & `role_audit_log` constraints:**
   ```sql
   ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_role_check;
   ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_role_check
     CHECK (role IN ('admin', 'moderator', 'producer', 'performer'));

   ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_check;
   ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_check
     CHECK (assigned_by != user_id OR role IN ('producer', 'performer'));

   ALTER TABLE public.role_audit_log DROP CONSTRAINT IF EXISTS role_audit_log_new_role_check;
   ALTER TABLE public.role_audit_log ADD CONSTRAINT role_audit_log_new_role_check
     CHECK (new_role IN ('admin', 'moderator', 'producer', 'performer')) NOT VALID;
   ```

2. **Update `assign_default_role()` trigger function:**
   - Creates the default organization (`<email_prefix>'s Organization`, handling `unique_violation` with UUID suffix) and inserts `(new_org_id, NEW.id, 'producer-admin')` into `public.organization_members`.
   - Also inserts `(NEW.id, 'producer', NEW.id, 'Default role assigned at registration')` into `public.user_roles` (`ON CONFLICT DO NOTHING` / guarded so re-runs are safe).

3. **Backfill existing org-member users lacking an active `user_roles` row:**
   ```sql
   INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active)
   SELECT DISTINCT om.user_id, 'producer', om.user_id, 'Backfilled default producer role', true
   FROM public.organization_members om
   LEFT JOIN public.user_roles ur ON ur.user_id = om.user_id AND ur.is_active = true
   WHERE om.is_active = true
     AND ur.id IS NULL;
   ```

4. **Update `get_admin_users()` RPC:**
   - Change `COALESCE(ur.role, 'performer')::TEXT` to `COALESCE(ur.role, 'producer')::TEXT` so fallback matches `public.get_user_role()` and the new default.

5. **Add `admin_assign_user_role(target_user_id UUID, new_role TEXT, role_notes TEXT DEFAULT NULL)` RPC:**
   - `SECURITY DEFINER SET search_path = public`.
   - Validates caller: `IF public.get_user_role(auth.uid()) != 'admin' THEN RAISE EXCEPTION 'Permission denied: admin role required'; END IF;`
   - Validates `new_role IN ('admin', 'moderator', 'producer', 'performer')`.
   - Prevents self-demotion: `IF target_user_id = auth.uid() AND new_role != 'admin' THEN RAISE EXCEPTION 'Cannot demote yourself from admin role'; END IF;`
   - Deactivates existing active `user_roles` for `target_user_id`, inserts new active row with `assigned_by = auth.uid()`, `notes = role_notes`.
   - If `new_role = 'producer'` and `target_user_id` has no active `organization_members` row, creates a default organization and adds `target_user_id` as `'producer-admin'` so they can immediately create shows.
   - Returns the newly inserted `public.user_roles` row.
   - `GRANT EXECUTE ON FUNCTION public.admin_assign_user_role(UUID, TEXT, TEXT) TO authenticated;`

6. **Harden `organization_members` and `org_invitations` RLS & add `get_org_members_with_users` RPC:**
   - `organization_members`:
     - Drop `"Creator can insert initial membership"` (`WITH CHECK (user_id = auth.uid())`).
     - Recreate `"Creator can insert initial membership"` for `INSERT`:
       ```sql
       WITH CHECK (
         user_id = auth.uid()
         AND EXISTS (
           SELECT 1 FROM public.organizations o
           WHERE o.id = org_id AND o.created_by = auth.uid()
         )
       )
       ```
     - Add `"Admins can manage org members"` on `public.organization_members` `FOR ALL USING (public.get_user_role(auth.uid()) = 'admin')`.
     - Add `"Invited users can accept membership"` or handle acceptance via a `SECURITY DEFINER` RPC `accept_org_invitation(invite_token TEXT)` so users cannot self-insert into arbitrary orgs without a valid pending invitation matching their token/email.
   - `org_invitations`:
     - Drop `"Users can view invitations by token"` (`USING (auth.uid() IS NOT NULL)`).
     - Replace with `"Users can view own invitations"` (`FOR SELECT USING (LOWER(invited_email) = LOWER(auth.email()))`) + `"Admins can manage all invitations"` (`FOR ALL USING (public.get_user_role(auth.uid()) = 'admin')`).
   - `get_org_members_with_users(target_org_id UUID)`:
     - `SECURITY DEFINER SET search_path = public`.
     - Verifies caller is an active member of `target_org_id` (`target_org_id = ANY(public.get_user_org_ids())`) OR `public.get_user_role(auth.uid()) = 'admin'`.
     - Returns `(id, org_id, user_id, email, role, is_active, joined_at, invited_by, created_at, updated_at)` joined with `auth.users`.
     - `GRANT EXECUTE ON FUNCTION public.get_org_members_with_users(UUID) TO authenticated;`

---

### 5.2 Services & Types Changes

1. **`app/types/org-types.ts`:**
   - Update `GlobalRole = 'admin' | 'moderator' | 'producer' | 'performer'`.

2. **`app/services/role-service.ts`:**
   - `getUserRoles(userId)`:
     - Filter `globalRoles` to `['admin', 'moderator', 'producer', 'performer']`.
     - Compute `isProducer: globalRoles.includes('producer') || orgMemberships.length > 0`.
   - `assignRole(userId, role, notes)`:
     - Call `supabase.rpc('admin_assign_user_role', { target_user_id: userId, new_role: role, role_notes: notes ?? null })` (with fallback or clean error mapping if RPC returns an error), invalidate `roleCache`, and return `UserRole`.
   - `getUserRole(userId)`:
     - Keep `'producer'` fallback consistent with SQL `get_user_role()`.

3. **`app/contexts/role-context.tsx`:**
   - Fix derived single `role` in `refreshRole()`:
     ```ts
     if (roleSet.isAdmin) {
       setRole('admin');
     } else if (roleSet.isModerator) {
       setRole('moderator');
     } else if (roleSet.globalRoles.length > 0) {
       setRole(roleSet.globalRoles[0]);
     } else if (roleSet.isProducer) {
       setRole('producer');
     } else {
       setRole('performer');
     }
     ```
   - Fix `hasPermission(permission)` so it checks permissions for the derived `role` **plus** `ROLE_PERMISSIONS.producer` when `isProducer` is true and `ROLE_PERMISSIONS.performer` when `isPerformer` is true. That way multi-role users (e.g., an `admin` or `performer` who is also in an org) get their full combined permissions.

4. **`app/services/org-service.ts`:**
   - `getOrgMembers(orgId)`: call `rpc('get_org_members_with_users', { target_org_id: orgId })` and map `email` onto `member.user = { id: row.user_id, email: row.email }`.
   - `acceptInvitation(token)`: call `rpc('accept_org_invitation', { invite_token: token })` (or fall back cleanly if mocked in unit tests).

5. **`app/services/shows-service.ts`:**
   - Add `reorderToBookPerformers(updates: Array<{ id: string; position: number }>): Promise<{ error: any }>`:
     - Runs parallel `supabase.from('show_to_book_performers').update({ position }).eq('id', id)` calls, returning `{ error: firstError || null }` (matching `reorderShowInstancePerformers`).

---

### 5.3 UI & Route Changes

1. **To Book Reordering (`to-book-drawer.tsx`, `schedule-sheet.tsx`, `manage-shows.tsx`, `app.css`):**
   - **`ToBookDrawerProps`**: Add `onReorderItems?: (fromIndex: number, toIndex: number) => void`.
   - **`ToBookDrawer`**:
     - Track `draggedIndex` and `dragOverIndex` for intra-list drag-and-drop when `!readOnly && onReorderItems`.
     - On `.to-book-card`:
       - `onDragStart`: set `draggedIndex = idx` and call `onDragStartItem(item, e)`.
       - `onDragOver`: if `draggedIndex !== null` and `!readOnly`, `e.preventDefault(); e.stopPropagation(); setDragOverIndex(idx);`.
       - `onDrop`: if `draggedIndex !== null` and `!readOnly`, `e.preventDefault(); e.stopPropagation();` if `draggedIndex !== idx`, call `onReorderItems(draggedIndex, idx)`. Reset drag state.
       - `onKeyDown`: `Alt+ArrowUp` moves `idx -> idx - 1` (if `idx > 0`); `Alt+ArrowDown` moves `idx -> idx + 1` (if `idx < items.length - 1`).
     - Render Move Up (`FaArrowUp`, `aria-label="Move ${stageName} up"`, `disabled={idx === 0}`) and Move Down (`FaArrowDown`, `aria-label="Move ${stageName} down"`, `disabled={idx === items.length - 1}`) buttons when `!readOnly && onReorderItems`.
   - **`ScheduleSheet`**: Pass `onReorderToBookPerformers` to `ToBookDrawer`.
   - **`manage-shows.tsx`**: Add `handleReorderToBookPerformers(fromIndex, toIndex)` using `applyOptimisticMutation` to reorder `toBookPerformers`, reassign `position: idx`, rollback on error, and call `showsService.reorderToBookPerformers`.
   - **`app.css`**: Add `.to-book-card-drop-target` highlight style.

2. **User Management (`app/routes/admin/users.tsx`):**
   - Update `const roles: Role[] = ['admin', 'moderator', 'producer', 'performer'];`.
   - Replace emoji `🔍` in search `InputGroup.Text` with `<FaSearch aria-hidden="true" />` from `react-icons/fa` (per `CLAUDE.md`).
   - Disable "Change Role" button (or show tooltip) on the current admin's own row if desired, while keeping `RoleService`'s self-demotion guard intact.

3. **Navigation (`app/components/nav-bar.tsx`):**
   - Remove dead links `/admin/shows` ("All Shows Management") and `/admin/performers` ("Performer Management") from the `Administration` dropdown section.
   - Add an `Organization` section in the user dropdown when `activeOrg` is present:
     - `Organization Members` (`/org/${activeOrg.id}/members`) — visible to all org members and global `admin`.
     - `Organization Settings` (`/org/${activeOrg.id}/settings`) — visible when user is `producer-admin` of `activeOrg` or global `admin`.

4. **Org Management Routes (`app/routes/org/org-settings.tsx`, `app/routes/org/org-members.tsx`):**
   - **`OrgSettings`**:
     - Wrap in `<ProtectedRoute>`.
     - Check if user is `producer-admin` of `orgId` (via `orgMemberships`) or `isAdmin`; if not, render an `Access Denied` alert.
     - Show success feedback alert on save (`Organization settings saved.`).
   - **`OrgMembers`**:
     - Wrap in `<ProtectedRoute>`.
     - Check if user is a member of `orgId` (via `orgMemberships`) or `isAdmin`; if not, render an `Access Denied` alert.
     - Compute `canManageOrg = isAdmin || orgMemberships.some(m => m.orgId === orgId && m.role === 'producer-admin')`.
     - Display member email (`member.user?.email ?? member.user_id`).
     - When `canManageOrg` is true:
       - Show "Invite Member" form (email + role `producer-user` | `producer-admin`) calling `orgService.inviteMember`, displaying the generated invite link (`/invite/${inv.token}`) with a copy button.
       - Show role `<Form.Select>` (`producer-admin` / `producer-user`) per member calling `orgService.updateMemberRole` (with error alert if last-admin trigger rejects).
       - Show "Remove" button per member calling `orgService.removeMember` (with error alert if last-admin trigger rejects).
       - Show "Revoke" button on pending invitations calling `orgService.revokeInvitation`.

5. **Shows Producing (`app/routes/shows/shows-producing.tsx`):**
   - Protect with `<ProtectedRoute customAccessCheck={() => isProducer || isAdmin || isModerator} accessDeniedMessage="Only producers and administrators can access producing shows." />` (or redirect performers to `/shows/performing`).

---

## 6. Testing Strategy

### 6.1 Unit & Integration Tests (Jest)
- **To Book Reordering:**
  - `to-book-drawer.test.tsx`: Move Up/Down buttons (enabled/disabled bounds, click calls `onReorderItems`), `Alt+ArrowUp`/`Alt+ArrowDown`, intra-drawer drag-and-drop reordering, hidden/disabled in `readOnly` mode.
  - `schedule-sheet.test.tsx`: `onReorderToBookPerformers` wired to `ToBookDrawer`; dragging To Book card onto date column still triggers `onDropToBookPerformer`.
  - `manage-shows.test.tsx`: `handleReorderToBookPerformers` optimistic update, `reorderToBookPerformers` call, and rollback + error alert on failure.
  - `shows-service.test.ts`: `reorderToBookPerformers` updates each row and surfaces first error.
- **Role & Org Services / Contexts:**
  - `role-service.test.ts`: `getUserRoles` includes `'producer'`, `assignRole` calls `admin_assign_user_role` RPC and handles errors.
  - `role-context.test.tsx`: Producer-only user derives `role === 'producer'` (not `'performer'`), `hasPermission` combines global + `isProducer` + `isPerformer` permissions.
  - `org-service.test.ts`: `getOrgMembers` calls `get_org_members_with_users` RPC and populates `member.user.email`.
- **Complete Role UI Restriction Regression Matrix (Jest):**
  - `nav-bar.test.tsx`: Verify exact nav links, role badge, org switcher, and dropdown items for `admin`, `moderator`, `producer`, `performer`, `producer+performer`, and unauthenticated; verify `/admin/shows` and `/admin/performers` are gone; verify `/org/:id/members` and `/org/:id/settings` visibility for `producer-admin` vs `producer-user`.
  - `app/routes/admin/__tests__/users.test.tsx`: Verify `'producer'` is in filter & assign modal, admin can assign `'producer'`, non-admins see Access Denied.
  - `app/routes/org/__tests__/org-settings.test.tsx` & `org-members.test.tsx`: Verify `producer-admin` and `admin` can manage; `producer-user` has read-only members view and Access Denied on settings; non-members/performers see Access Denied.
  - `app/routes/__tests__/shows-admin.test.tsx` (or `shows-producing.test.tsx`): Verify `performer` cannot access `/shows/producing`.

### 6.2 End-to-End Tests (Playwright in `e2e/`)
- `e2e/booking-to-book-dnd.spec.ts`: Add E2E test reordering items in To Book drawer (via Move Down/Up and drag-and-drop), reloading page, and verifying persisted order.
- `e2e/user-management.spec.ts`: Verify `'producer'` IS present in role filter and modal select; test assigning `'producer'` to `TEST_EMAIL` and reverting.
- `e2e/org-management.spec.ts`: Verify `OrgMembers` displays real email, supports inviting/revoking, role change, and enforces `producer-user` read-only / `OrgSettings` denial.
- `e2e/role-experience.spec.ts`: Complete E2E regression suite covering `admin`, `moderator`, `producer` (`producer-admin` and `producer-user`), and `performer`:
  - Navbar badge (`Admin`, `Moderator`, `Producer`, `Performer`) & nav links.
  - Profile capabilities (`Admin Access`, `Moderator Access`, `Producer Access`, `Performer Access`).
  - Route access & denials (`/admin/users`, `/shows/producing`, `/shows/performing`, `/org/:id/settings`, `/org/:id/members`).
  - Verify newly signed-up user defaults to `Producer` role + default organization.

---

## 7. Calls Made

- **Call: Restore `'producer'` as a `GlobalRole` in `user_roles` while keeping `organization_members` for org scoping** — The request explicitly asks for both default role `producer` at sign-up and assigning `producer` in User Management (`/admin/users`). Restoring `'producer'` in `user_roles` satisfies both without breaking multi-org isolation or `shows.org_id`.
- **Call: Sign-up trigger creates BOTH a `user_roles` (`'producer'`) row AND a default org (`'producer-admin'`)** — Without a default org, `ShowsProducing` (`handleCreateShow`) cannot create shows because `shows.org_id` is `NOT NULL` and `activeOrg` would be `null`.
- **Call: Auto-provision a default org in `admin_assign_user_role` when promoting an org-less user to `'producer'`** — Ensures a `performer` promoted to `producer` in `/admin/users` immediately has an `activeOrg` to create shows in.
- **Call: Support both drag-and-drop AND Move Up/Down buttons (+ `Alt+ArrowUp/Down`) for To Book ordering** — Matches `LineupSlotCell` accessibility and keyboard patterns while supporting mouse drag-and-drop.
- **Call: Remove dead `/admin/shows` and `/admin/performers` links from `NavBar` instead of recreating deleted pages** — Those routes were previously removed (`removed-routes-smoke.test.ts`); removing the dead links eliminates 404s for admins and moderators.
- **Call: Allow both org `producer-admin` and global `admin` to manage org settings and members, while keeping `producer-user` read-only on `OrgMembers` and denied on `OrgSettings`** — Aligns UI access with existing `organizations` RLS policies and completes the org permission model.
