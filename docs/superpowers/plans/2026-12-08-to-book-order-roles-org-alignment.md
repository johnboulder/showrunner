# To Book Ordering, Default Producer Role, User/Org Role Alignment, and Role Regression Tests — Implementation Plan

> **Spec:** [2026-12-08-to-book-order-roles-org-alignment-design.md](../specs/2026-12-08-to-book-order-roles-org-alignment-design.md)
> **Goal:** Deliver arrangeable "To Book" lists, restore `'producer'` as default sign-up role and admin-assignable global role, align and harden Org & User Management (RLS, RPCs, NavBar, OrgSettings, OrgMembers, ShowsProducing), and add full Jest + Playwright role regression suites.

---

## File Map

| File | Action | Purpose |
| :--- | :--- | :--- |
| `supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql` | Create | Restore `'producer'` constraints, update `assign_default_role()` & `get_admin_users()`, backfill `user_roles`, add `admin_assign_user_role`, `get_org_members_with_users`, `accept_org_invitation`, harden `organization_members` & `org_invitations` RLS |
| `app/__tests__/producer-role-org-alignment-migration.test.ts` | Create | Static SQL verification tests for the new migration |
| `app/types/org-types.ts` | Modify | Add `'producer'` to `GlobalRole` |
| `app/services/role-service.ts` | Modify | Include `'producer'` in `getUserRoles()`, compute `isProducer`, update `assignRole()` to call `admin_assign_user_role` RPC |
| `app/contexts/role-context.tsx` | Modify | Derive `role === 'producer'` when `isProducer` (not `'performer'`), combine global + `isProducer` + `isPerformer` permissions in `hasPermission()` |
| `app/services/__tests__/role-service.test.ts` | Modify | Test `'producer'` in `getUserRoles` and `admin_assign_user_role` RPC in `assignRole` |
| `app/contexts/__tests__/role-context.test.tsx` | Modify | Test `role === 'producer'` derivation and combined `hasPermission()` |
| `app/services/org-service.ts` | Modify | Use `get_org_members_with_users` RPC in `getOrgMembers()` and `accept_org_invitation` RPC in `acceptInvitation()` |
| `app/services/__tests__/org-service.test.ts` | Modify | Test `getOrgMembers` RPC mapping and `acceptInvitation` RPC |
| `app/services/shows-service.ts` | Modify | Add `reorderToBookPerformers(updates)` |
| `app/routes/shows/manage/components/to-book-drawer.tsx` | Modify | Intra-list drag-and-drop, Move Up/Down buttons, `Alt+ArrowUp`/`Alt+ArrowDown` |
| `app/routes/shows/manage/components/schedule-sheet.tsx` | Modify | Pass `onReorderToBookPerformers` to `ToBookDrawer` |
| `app/routes/shows/manage/manage-shows.tsx` | Modify | Add `handleReorderToBookPerformers` with optimistic update + rollback |
| `app/app.css` | Modify | Add `.to-book-card-drop-target` style |
| `app/services/__tests__/shows-service.test.ts` | Modify | Test `reorderToBookPerformers` |
| `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx` | Modify | Test reordering buttons, keyboard shortcuts, drag-and-drop, `readOnly` |
| `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` | Modify | Test `onReorderToBookPerformers` wiring & date-drop coexistence |
| `app/routes/shows/manage/__tests__/manage-shows.test.tsx` | Modify | Test `handleReorderToBookPerformers` optimistic update & rollback |
| `app/routes/admin/users.tsx` | Modify | Add `'producer'` to `roles` array, replace `🔍` with `<FaSearch />`, disable self-role-change button |
| `app/routes/admin/__tests__/users.test.tsx` | Modify | Test `'producer'` in filter/modal and assigning `'producer'` |
| `app/routes/shows/shows-producing.tsx` | Modify | Add `customAccessCheck` on `<ProtectedRoute>` for producer/admin/moderator |
| `app/routes/shows/__tests__/shows-producing.test.tsx` | Modify | Test `performer`-only user sees Access Denied on `/shows/producing` |
| `app/components/nav-bar.tsx` | Modify | Remove dead `/admin/shows` & `/admin/performers` links; add `Organization` section with `/org/:id/members` & `/org/:id/settings` |
| `app/components/__tests__/nav-bar.test.tsx` | Modify | Full role & org-role regression matrix for `NavBar` |
| `app/routes/org/org-settings.tsx` | Modify | Wrap in `<ProtectedRoute>`, check `producer-admin` or `isAdmin`, show save success alert |
| `app/routes/org/org-members.tsx` | Modify | Wrap in `<ProtectedRoute>`, check org membership or `isAdmin`, add invite/role-change/remove/revoke UI for `canManageOrg` |
| `app/routes/org/__tests__/org-settings.test.tsx` | Modify | Test `producer-admin`, `admin`, `producer-user` denial, non-member denial, save feedback |
| `app/routes/org/__tests__/org-members.test.tsx` | Modify | Test `producer-admin` actions, `producer-user` read-only, non-member denial |
| `e2e/booking-to-book-dnd.spec.ts` | Modify | Add E2E test for To Book reordering persistence across reload |
| `e2e/user-management.spec.ts` | Modify | Assert `'producer'` in filter/select and test assigning/reverting `'producer'` |
| `e2e/org-management.spec.ts` | Modify | Verify real member emails, invite/revoke, role change, `producer-user` restrictions |
| `e2e/role-experience.spec.ts` | Modify | Full E2E role matrix (`admin`, `moderator`, `producer-admin`, `producer-user`, `performer`, new signup) |

---

### Task 1: Database Migration — Restore `producer` Role, Default Role Trigger, RPCs, and Org RLS Hardening

- **Complexity:** `judgment`
- **Consumes:** Existing schema in `supabase/migrations/20260320020000_migrate_producers_to_orgs.sql`, `20260321010000_default_org_on_signup.sql`, `20260322010000_admin_get_users_rpc.sql`.
- **Produces:** Migration `supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql` and static verification test `app/__tests__/producer-role-org-alignment-migration.test.ts`.

#### Steps (TDD)
1. **Write failing test** `app/__tests__/producer-role-org-alignment-migration.test.ts` (following `app/__tests__/show-sharing-migration.test.ts`):
   - Assert `supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql` exists and contains no `VARCHAR`.
   - Assert `user_roles_role_check`, `user_roles_check`, and `role_audit_log_new_role_check` include `'producer'`.
   - Assert `assign_default_role()` inserts into both `public.organizations` / `public.organization_members` and `public.user_roles` (`'producer'`).
   - Assert backfill `INSERT INTO public.user_roles` for active org members without active `user_roles`.
   - Assert `public.get_admin_users()` uses `COALESCE(ur.role, 'producer')::TEXT`.
   - Assert `SECURITY DEFINER` + `SET search_path = public` + `GRANT EXECUTE ... TO authenticated` for `public.admin_assign_user_role(UUID, TEXT, TEXT)`, `public.get_org_members_with_users(UUID)`, and `public.accept_org_invitation(TEXT)`.
   - Assert `organization_members` drops `"Creator can insert initial membership"` and recreates it checking `organizations.created_by = auth.uid()`, plus `"Admins can manage org members"`.
   - Assert `org_invitations` drops `"Users can view invitations by token"` and adds `"Users can view own invitations"` and `"Admins can manage all invitations"`.
2. Run `npx jest app/__tests__/producer-role-org-alignment-migration.test.ts` and confirm it fails.
3. **Create** `supabase/migrations/20261208000000_producer_default_role_and_org_rls_alignment.sql`:
   - Restore `'producer'` in `user_roles_role_check`, `user_roles_check` (`assigned_by != user_id OR role IN ('producer', 'performer')`), and `role_audit_log_new_role_check` (`NOT VALID`).
   - Recreate `public.assign_default_role()` (`SECURITY DEFINER SET search_path = public`) to create `<email_prefix>'s Organization` (with `unique_violation` UUID-prefix fallback), insert `(new_org_id, NEW.id, 'producer-admin')` into `public.organization_members`, and insert `(NEW.id, 'producer', NEW.id, 'Default role assigned at registration', true)` into `public.user_roles` (guarded by `IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.id AND is_active = true)`).
   - Backfill existing active `organization_members` lacking an active `user_roles` row with `'producer'`.
   - Update `public.get_admin_users()` to use `COALESCE(ur.role, 'producer')::TEXT`.
   - Create `public.admin_assign_user_role(target_user_id UUID, new_role TEXT, role_notes TEXT DEFAULT NULL)` returning `public.user_roles` (`SECURITY DEFINER SET search_path = public`):
     - Check `public.get_user_role(auth.uid()) != 'admin'` -> `RAISE EXCEPTION 'Permission denied: admin role required'`.
     - Check `new_role NOT IN ('admin', 'moderator', 'producer', 'performer')` -> `RAISE EXCEPTION 'Invalid role: %', new_role`.
     - Check `target_user_id = auth.uid() AND new_role != 'admin'` -> `RAISE EXCEPTION 'Cannot demote yourself from admin role'`.
     - `UPDATE public.user_roles SET is_active = false WHERE user_id = target_user_id AND is_active = true;`
     - `INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active) VALUES (target_user_id, new_role, auth.uid(), role_notes, true) RETURNING * INTO inserted_row;`
     - If `new_role = 'producer'` and `NOT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id = target_user_id AND is_active = true)`: look up `email` from `auth.users`, create default org, and insert `producer-admin` membership.
     - `RETURN inserted_row;`
   - Harden `organization_members` RLS:
     - `DROP POLICY IF EXISTS "Creator can insert initial membership" ON public.organization_members;`
     - Recreate `"Creator can insert initial membership"` `FOR INSERT WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = org_id AND o.created_by = auth.uid()))`.
     - `DROP POLICY IF EXISTS "Admins can manage org members" ON public.organization_members;`
     - `CREATE POLICY "Admins can manage org members" ON public.organization_members FOR ALL USING (public.get_user_role(auth.uid()) = 'admin') WITH CHECK (public.get_user_role(auth.uid()) = 'admin');`
   - Harden `org_invitations` RLS:
     - `DROP POLICY IF EXISTS "Users can view invitations by token" ON public.org_invitations;`
     - `DROP POLICY IF EXISTS "Users can view own invitations" ON public.org_invitations;`
     - `CREATE POLICY "Users can view own invitations" ON public.org_invitations FOR SELECT USING (LOWER(invited_email) = LOWER(auth.email()));`
     - `DROP POLICY IF EXISTS "Admins can manage all invitations" ON public.org_invitations;`
     - `CREATE POLICY "Admins can manage all invitations" ON public.org_invitations FOR ALL USING (public.get_user_role(auth.uid()) = 'admin') WITH CHECK (public.get_user_role(auth.uid()) = 'admin');`
   - Create `public.get_org_members_with_users(target_org_id UUID)` (`RETURNS TABLE (id UUID, org_id UUID, user_id UUID, email TEXT, role TEXT, is_active BOOLEAN, joined_at TIMESTAMPTZ, invited_by UUID, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ)`, `SECURITY DEFINER SET search_path = public`):
     - Verify `target_org_id = ANY(public.get_user_org_ids()) OR public.get_user_role(auth.uid()) = 'admin'`; else `RAISE EXCEPTION 'Permission denied'`.
     - Query `public.organization_members om LEFT JOIN auth.users u ON u.id = om.user_id WHERE om.org_id = target_org_id AND om.is_active = true ORDER BY om.joined_at ASC`.
   - Create `public.accept_org_invitation(invite_token TEXT)` (`RETURNS public.organization_members`, `SECURITY DEFINER SET search_path = public`):
     - Require `auth.uid() IS NOT NULL`.
     - Look up invitation by `token = invite_token`; validate `status = 'pending'`, `expires_at >= now()`, and `LOWER(invited_email) = LOWER(auth.email())`.
     - Insert into `public.organization_members (org_id, user_id, role, is_active, invited_by)` (or reactivate if existing inactive row), mark invitation `status = 'accepted', accepted_at = now()`, and return the member row.
   - `GRANT EXECUTE` on all three RPCs to `authenticated`.
4. Run `npx jest app/__tests__/producer-role-org-alignment-migration.test.ts` and verify pass.
5. Commit: `feat(db): restore producer global role, default trigger, and harden org RLS`.

---

### Task 2: Types, `RoleService`, and `RoleContext` Alignment for `producer` & Combined Permissions

- **Complexity:** `judgment`
- **Consumes:** `admin_assign_user_role` RPC from Task 1; existing `app/types/org-types.ts`, `app/services/role-service.ts`, `app/contexts/role-context.tsx`.
- **Produces:** Updated `GlobalRole`, `RoleService` (`getUserRoles`, `assignRole`), `RoleContext` (derived `role` & `hasPermission`), and passing unit tests in `role-service.test.ts` & `role-context.test.tsx`.

#### Steps (TDD)
1. **Update tests first:**
   - In `app/services/__tests__/role-service.test.ts`:
     - Add test verifying `getUserRoles` includes `'producer'` in `globalRoles` and sets `isProducer: true` when `user_roles` has `'producer'` even if `orgMemberships` is empty, as well as when `orgMemberships.length > 0`.
     - Update/add tests for `assignRole(userId, 'producer', notes)` verifying `supabase.rpc('admin_assign_user_role', { target_user_id: userId, new_role: 'producer', role_notes: notes ?? null })` is called, cache is invalidated, and RPC errors are returned cleanly.
   - In `app/contexts/__tests__/role-context.test.tsx`:
     - Add test: producer-only user (`globalRoles: ['producer']`, `isProducer: true`, `orgMemberships: [{ orgId: 'o1', orgName: 'Org', role: 'producer-admin' }]`) derives `role === 'producer'` (not `'performer'`) and `hasPermission(PERMISSIONS.SHOW_CREATE) === true`.
     - Add test: user with `globalRoles: []` and `orgMemberships: [{ ... }]` (`isProducer: true`) derives `role === 'producer'` and `hasPermission(PERMISSIONS.SHOW_CREATE) === true`.
     - Add test: user with `globalRoles: ['performer']` AND `isProducer: true` has both `PERMISSIONS.SHOW_CREATE` (from producer) and `PERMISSIONS.PERFORMER_PROFILES_VIEW` (from performer).
     - Add test: `admin` who is also `isProducer: true` has both `PERMISSIONS.USER_MANAGEMENT` and `PERMISSIONS.SHOW_CREATE`.
2. Run `npx jest app/services/__tests__/role-service.test.ts app/contexts/__tests__/role-context.test.tsx` and verify new tests fail.
3. **Implement changes:**
   - `app/types/org-types.ts`:
     - Update `export type GlobalRole = 'admin' | 'moderator' | 'producer' | 'performer';`
   - `app/services/role-service.ts`:
     - In `getUserRoles(userId)`: filter `globalRoles` with `['admin', 'moderator', 'producer', 'performer'].includes(r)` and compute `isProducer: globalRoles.includes('producer') || orgMemberships.length > 0`.
     - In `assignRole(userId, role, notes)`: keep auth, `USER_MANAGEMENT`, and self-demotion checks; replace direct `update`+`insert` with `await this.supabaseClient.rpc('admin_assign_user_role', { target_user_id: userId, new_role: role, role_notes: notes ?? null })`. Map returned row to `UserRole`, invalidate `roleCache`, and return `{ data: userRole, error: null }` (or `{ data: null, error }`).
     - In `getUsersByRole(role)`: change fallback `(item.role || 'producer') as Role`.
   - `app/contexts/role-context.tsx`:
     - In `refreshRole()`:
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
     - In `hasPermission(permission)`: combine `getRolePermissions(role)` with `isProducer ? getRolePermissions('producer') : []` and `isPerformer ? getRolePermissions('performer') : []` before calling `checkPermissionInList(permission, combinedPermissions)`. Include `isProducer` and `isPerformer` in `useCallback` dependencies.
4. Run `npx jest app/services/__tests__/role-service.test.ts app/contexts/__tests__/role-context.test.tsx` and verify all pass.
5. Commit: `feat(roles): restore producer GlobalRole, use admin_assign_user_role RPC, and combine RoleContext permissions`.

---

### Task 3: `OrgService` RPC Integration (`getOrgMembers` & `acceptInvitation`)

- **Complexity:** `routine`
- **Consumes:** `get_org_members_with_users` and `accept_org_invitation` RPCs from Task 1.
- **Produces:** Updated `app/services/org-service.ts` and `app/services/__tests__/org-service.test.ts`.

#### Steps (TDD)
1. **Update tests** in `app/services/__tests__/org-service.test.ts`:
   - Test `getOrgMembers('org-1')` calls `supabase.rpc('get_org_members_with_users', { target_org_id: 'org-1' })` and maps `email` onto `member.user = { id: row.user_id, email: row.email }`.
   - Test `acceptInvitation('token-123')` calls `supabase.rpc('accept_org_invitation', { invite_token: 'token-123' })` and returns `{ data, error: null }`, or `{ data: null, error }` when unauthenticated or RPC fails.
2. Run `npx jest app/services/__tests__/org-service.test.ts` and confirm failures.
3. **Implement** in `app/services/org-service.ts`:
   - Update `getOrgMembers(orgId)`:
     ```ts
     const { data, error } = await this.supabaseClient.rpc('get_org_members_with_users', {
       target_org_id: orgId,
     });
     if (error) return { data: null, error };
     const members: OrganizationMember[] = (data ?? []).map((row: any) => ({
       id: row.id,
       org_id: row.org_id,
       user_id: row.user_id,
       role: row.role,
       is_active: row.is_active,
       joined_at: row.joined_at,
       invited_by: row.invited_by,
       created_at: row.created_at,
       updated_at: row.updated_at,
       user: { id: row.user_id, email: row.email ?? row.user_id },
     }));
     return { data: members, error: null };
     ```
   - Update `acceptInvitation(token)`:
     ```ts
     const userId = await this.getCurrentUserId();
     if (!userId) {
       return { data: null, error: { message: 'User not authenticated' } };
     }
     const { data, error } = await this.supabaseClient.rpc('accept_org_invitation', {
       invite_token: token,
     });
     if (error) {
       return { data: null, error };
     }
     return { data, error: null };
     ```
4. Run `npx jest app/services/__tests__/org-service.test.ts` and verify all pass.
5. Commit: `feat(org): use RPCs for getOrgMembers emails and acceptInvitation`.

---

### Task 4: `ShowsService.reorderToBookPerformers` and `ToBookDrawer` Reordering UI & Wiring

- **Complexity:** `judgment`
- **Consumes:** Existing `show_to_book_performers` service methods in `app/services/shows-service.ts`, `ToBookDrawer`, `ScheduleSheet`, `manage-shows.tsx`, `app/app.css`.
- **Produces:** `showsService.reorderToBookPerformers`, intra-list drag-and-drop + Move Up/Down buttons + `Alt+ArrowUp`/`Alt+ArrowDown` in `ToBookDrawer`, wired through `ScheduleSheet` and `manage-shows.tsx` with optimistic UI + rollback, and full Jest test coverage.

#### Steps (TDD)
1. **Write failing tests:**
   - `app/services/__tests__/shows-service.test.ts`: Test `showsService.reorderToBookPerformers([{ id: 'tb-1', position: 1 }, { id: 'tb-2', position: 0 }])` updates `show_to_book_performers` rows and returns `{ error: null }` on success or `{ error: firstError }` on failure.
   - `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`:
     - Move Up (`aria-label="Move <stageName> up"`) is disabled on index 0; Move Down (`aria-label="Move <stageName> down"`) is disabled on last item.
     - Clicking Move Down on item 0 calls `onReorderItems(0, 1)`; clicking Move Up on item 1 calls `onReorderItems(1, 0)`.
     - `Alt+ArrowDown` on card 0 calls `onReorderItems(0, 1)`; `Alt+ArrowUp` on card 1 calls `onReorderItems(1, 0)`.
     - Dragging card 0 and dropping onto card 1 calls `onReorderItems(0, 1)` and stops propagation.
     - When `readOnly={true}`, Move Up/Down buttons are not rendered and drag/keyboard reorder does not fire.
   - `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`:
     - Verify `onReorderToBookPerformers` prop is forwarded to `ToBookDrawer` and dragging a To Book card onto a date column still calls `onDropToBookPerformer`.
   - `app/routes/shows/manage/__tests__/manage-shows.test.tsx`:
     - Verify reordering in `ToBookDrawer` optimistically reorders items, calls `showsService.reorderToBookPerformers` with updated `{ id, position }` pairs, and rolls back + shows error alert if the service returns an error.
2. Run the four Jest test files and confirm new tests fail.
3. **Implement:**
   - `app/services/shows-service.ts`:
     ```ts
     async reorderToBookPerformers(
       updates: Array<{ id: string; position: number }>
     ): Promise<{ error: any }> {
       const results = await Promise.all(
         updates.map((u) =>
           supabase
             .from('show_to_book_performers')
             .update({ position: u.position })
             .eq('id', u.id)
         )
       );
       const failed = results.find((r) => r.error);
       return { error: failed?.error ?? null };
     },
     ```
   - `app/routes/shows/manage/components/to-book-drawer.tsx`:
     - Import `FaArrowUp, FaArrowDown` from `react-icons/fa`.
     - Add `onReorderItems?: (fromIndex: number, toIndex: number) => void;` to `ToBookDrawerProps`.
     - Track `const [draggedIndex, setDraggedIndex] = useState<number | null>(null);` and `const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);`.
     - On `.to-book-card`:
       - Add class `${dragOverIndex === idx && draggedIndex !== idx ? 'to-book-card-drop-target' : ''}`.
       - Add `tabIndex={!readOnly && onReorderItems ? 0 : undefined}`.
       - `onDragStart`: if `!readOnly`, `setDraggedIndex(idx); onDragStartItem(item, e);`.
       - `onDragEnd`: reset `draggedIndex` and `dragOverIndex`, call `onDragEndItem()`.
       - `onDragOver`: if `!readOnly && onReorderItems && draggedIndex !== null`, `e.preventDefault(); e.stopPropagation(); setDragOverIndex(idx);`.
       - `onDrop`: if `!readOnly && onReorderItems && draggedIndex !== null`, `e.preventDefault(); e.stopPropagation(); if (draggedIndex !== idx) onReorderItems(draggedIndex, idx); setDraggedIndex(null); setDragOverIndex(null);`.
       - `onKeyDown`: if `!readOnly && onReorderItems && e.altKey`, handle `ArrowUp` (`idx > 0` -> `onReorderItems(idx, idx - 1)`) and `ArrowDown` (`idx < items.length - 1` -> `onReorderItems(idx, idx + 1)`).
       - Render Move Up (`FaArrowUp`, `disabled={idx === 0}`, `aria-label={`Move ${stageName} up`}`) and Move Down (`FaArrowDown`, `disabled={idx === items.length - 1}`, `aria-label={`Move ${stageName} down`}`) buttons when `!readOnly && onReorderItems`.
   - `app/routes/shows/manage/components/schedule-sheet.tsx`:
     - Add `onReorderToBookPerformers?: (fromIndex: number, toIndex: number) => void;` to `ScheduleSheetProps` and destructure it.
     - Pass `onReorderItems={onReorderToBookPerformers}` to `<ToBookDrawer />`.
   - `app/routes/shows/manage/manage-shows.tsx`:
     - Add `handleReorderToBookPerformers = async (fromIndex: number, toIndex: number) => { ... }`:
       - Guard bounds (`fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= toBookPerformers.length || toIndex >= toBookPerformers.length`).
       - Compute reordered array with updated `position: idx`.
       - Use `applyOptimisticMutation` to set `toBookPerformers` to `reordered`, roll back to `prevList` on error, and call `showsService.reorderToBookPerformers(reordered.filter((item) => !isTempId(item.id)).map((item) => ({ id: item.id, position: item.position })))`.
     - Pass `onReorderToBookPerformers={handleReorderToBookPerformers}` to `<ScheduleSheet />`.
   - `app/app.css`:
     - Add `.to-book-card-drop-target { border-color: #2563eb; background: #eff6ff; }`.
4. Run all four Jest test files and verify pass.
5. Commit: `feat(shows): add drag-and-drop, button, and keyboard reordering to ToBookDrawer`.

---

### Task 5: Admin User Management (`producer` Option + `FaSearch`) & `ShowsProducing` Guard

- **Complexity:** `routine`
- **Consumes:** `GlobalRole` and `RoleService.assignRole` from Task 2; `ProtectedRoute`.
- **Produces:** Updated `app/routes/admin/users.tsx` & `app/routes/shows/shows-producing.tsx` with passing unit tests in `app/routes/admin/__tests__/users.test.tsx` & `app/routes/shows/__tests__/shows-producing.test.tsx`.

#### Steps (TDD)
1. **Update tests first:**
   - `app/routes/admin/__tests__/users.test.tsx`:
     - Assert `'producer'` is an option in both the role filter `<Form.Select>` and the Change Role modal `<Form.Select>`.
     - Assert admin can select `'producer'` in Change Role modal and submit, calling `assignRole(targetUserId, 'producer', ...)`.
     - Assert non-admin user sees Access Denied.
   - `app/routes/shows/__tests__/shows-producing.test.tsx`:
     - Assert a `performer`-only user (`isProducer: false, isAdmin: false, isModerator: false`) is blocked with `"Only producers and administrators can access producing shows."`.
     - Assert `producer`, `admin`, and `moderator` users can render `ShowsProducing`. (Ensure existing tests mock `isProducer: true` in their `useRole` mock.)
2. Run `npx jest app/routes/admin/__tests__/users.test.tsx app/routes/shows/__tests__/shows-producing.test.tsx` and confirm failures.
3. **Implement:**
   - `app/routes/admin/users.tsx`:
     - Import `FaSearch` from `'react-icons/fa'`.
     - Update `const roles: Role[] = ['admin', 'moderator', 'producer', 'performer'];`.
     - Replace `<InputGroup.Text>🔍</InputGroup.Text>` with `<InputGroup.Text><FaSearch aria-hidden="true" /></InputGroup.Text>`.
     - On the "Change Role" button in the user table, disable when `u.id === currentUser?.id` (`disabled={u.id === currentUser?.id}`, `title={u.id === currentUser?.id ? 'You cannot change your own role' : 'Change Role'}`).
   - `app/routes/shows/shows-producing.tsx`:
     - Destructure `isProducer, isModerator` alongside `isAdmin` from `useRole()`.
     - Pass `customAccessCheck={() => isProducer || isAdmin || isModerator}` and `accessDeniedMessage="Only producers and administrators can access producing shows."` to both `<ProtectedRoute>` wrappers in `ShowsProducing`.
4. Run `npx jest app/routes/admin/__tests__/users.test.tsx app/routes/shows/__tests__/shows-producing.test.tsx` and verify all pass.
5. Commit: `feat(admin,shows): add producer role to User Management and guard ShowsProducing`.

---

### Task 6: `NavBar` Alignment (Remove Dead Links, Add Org Links) & Role Regression Matrix

- **Complexity:** `judgment`
- **Consumes:** `useRole` (`role === 'producer'` from Task 2) and `useOrg` (`activeOrg`).
- **Produces:** Updated `app/components/nav-bar.tsx` and comprehensive role/org regression matrix in `app/components/__tests__/nav-bar.test.tsx`.

#### Steps (TDD)
1. **Update tests** in `app/components/__tests__/nav-bar.test.tsx`:
   - Verify `/admin/shows` ("All Shows Management") and `/admin/performers` ("Performer Management") are NOT rendered for `admin` or `moderator`.
   - Verify `Organization Members` (`/org/org-1/members`) is rendered in the user dropdown when `activeOrg` is `{ id: 'org-1', name: 'Test Org' }` for both `producer-admin` and `producer-user` (and `admin`).
   - Verify `Organization Settings` (`/org/org-1/settings`) is rendered in the user dropdown ONLY when `activeOrg` is present AND user is `producer-admin` of `activeOrg` OR `isAdmin` (NOT for `producer-user`).
   - Add/verify regression matrix tests across:
     - `admin`: `Admin` badge, `User Management` link, `Administration` dropdown header, no dead links.
     - `moderator`: `Moderator` badge, no `User Management` link, no dead links.
     - `producer` (producer-only): `Producer` badge, Shows link -> `/shows/producing`, no `User Management` link.
     - `performer` (performer-only): `Performer` badge, Shows link -> `/shows/performing`, no `User Management` link.
     - `producer+performer`: `Shows` dropdown with `Producing` (`/shows/producing`) and `Performing` (`/shows/performing`).
     - Unauthenticated: `Sign In` button, no protected nav links.
2. Run `npx jest app/components/__tests__/nav-bar.test.tsx` and confirm new tests fail.
3. **Implement** in `app/components/nav-bar.tsx`:
   - Import `useOrg` from `'../contexts/org-context'`.
   - Read `orgMemberships` from `useRole()` and `activeOrg` from `useOrg()`.
   - Compute `isActiveOrgAdmin = isAdmin || (!!activeOrg && orgMemberships.some(m => m.orgId === activeOrg.id && m.role === 'producer-admin'))`.
   - Remove the `/admin/shows` and `/admin/performers` `<NavDropdown.Item>` blocks from the `Administration` section (and only show `Administration` header/divider when `hasPermission(PERMISSIONS.USER_MANAGEMENT)` is true, so `moderator` doesn't see an empty `Administration` header).
   - Add an `Organization` section in `#user-dropdown` when `activeOrg` is truthy:
     ```tsx
     {activeOrg && (
       <>
         <NavDropdown.Divider />
         <NavDropdown.Header>Organization</NavDropdown.Header>
         <NavDropdown.Item as={Link} to={`/org/${activeOrg.id}/members`} onClick={closeMenu}>
           Organization Members
         </NavDropdown.Item>
         {isActiveOrgAdmin && (
           <NavDropdown.Item as={Link} to={`/org/${activeOrg.id}/settings`} onClick={closeMenu}>
             Organization Settings
           </NavDropdown.Item>
         )}
       </>
     )}
     ```
4. Run `npx jest app/components/__tests__/nav-bar.test.tsx` and verify all pass.
5. Commit: `feat(nav): remove dead admin links and add org settings/members navigation`.

---

### Task 7: `OrgSettings` and `OrgMembers` Access Control & Full Management UI

- **Complexity:** `judgment`
- **Consumes:** `orgService.getOrgMembers` (returning `member.user.email`) from Task 3; `ProtectedRoute` and `useRole`.
- **Produces:** Protected `OrgSettings` (with save feedback) and `OrgMembers` (with invite, role-change, remove, revoke actions for `canManageOrg`), plus updated `org-settings.test.tsx` and `org-members.test.tsx`.

#### Steps (TDD)
1. **Update tests** in `app/routes/org/__tests__/org-settings.test.tsx` and `app/routes/org/__tests__/org-members.test.tsx`:
   - Mock `useAuth` (authenticated `user: { id: 'user-1', email: 'admin@test.com' }`) and `useRole` (`orgMemberships`, `isAdmin`, `isLoading: false`, `hasPermission`, `hasRole`, `hasRoleOrHigher`) in both test files so `<ProtectedRoute>` renders properly.
   - `org-settings.test.tsx`:
     - Verify `producer-admin` of `org-1` and global `admin` can view/edit/save (and see `"Organization settings saved."` alert) and archive.
     - Verify `producer-user` of `org-1` sees `"You don't have permission to access this organization's settings."` (Access Denied).
     - Verify non-member sees Access Denied.
   - `org-members.test.tsx`:
     - Verify `producer-admin` of `org-1` and global `admin` see:
       - "Invite Member" form (email input, role select `producer-user`/`producer-admin`, submit button) calling `orgService.inviteMember` and displaying `/invite/<token>` link.
       - Per-member role `<Form.Select>` calling `orgService.updateMemberRole(member.id, nextRole)`.
       - Per-member "Remove" button (disabled or hidden on self, enabled on others) calling `orgService.removeMember(member.id)`.
       - Pending invitation "Revoke" button calling `orgService.revokeInvitation(inv.id)`.
       - Error alert displayed when `updateMemberRole` or `removeMember` returns an error (e.g., last-admin trigger).
     - Verify `producer-user` of `org-1` sees member list & emails (read-only), and does NOT see Invite form, role selects, Remove buttons, or Revoke buttons.
     - Verify non-member sees Access Denied.
2. Run `npx jest app/routes/org/__tests__/org-settings.test.tsx app/routes/org/__tests__/org-members.test.tsx` and confirm failures.
3. **Implement:**
   - `app/routes/org/org-settings.tsx`:
     - Import `ProtectedRoute` from `'../../components/protected-route'` and `useRole` from `'../../contexts/role-context'`.
     - Compute `canManageOrg = isAdmin || orgMemberships.some(m => m.orgId === orgId && m.role === 'producer-admin')`.
     - Wrap component return in `<ProtectedRoute customAccessCheck={() => canManageOrg} accessDeniedMessage="You don't have permission to access this organization's settings.">`.
     - Add `successMessage` state; on `handleSave` success, set `setSuccessMessage('Organization settings saved.')` and clear `error`.
   - `app/routes/org/org-members.tsx`:
     - Import `ProtectedRoute`, `useRole`, `useAuth`, and React Bootstrap `Form`, `Button`, `InputGroup`.
     - Compute `isMemberOrAdmin = isAdmin || orgMemberships.some(m => m.orgId === orgId)` and `canManageOrg = isAdmin || orgMemberships.some(m => m.orgId === orgId && m.role === 'producer-admin')`.
     - Wrap return in `<ProtectedRoute customAccessCheck={() => isMemberOrAdmin} accessDeniedMessage="You don't have permission to view this organization's members.">`.
     - Add state for `inviteEmail`, `inviteRole` (`'producer-user'`), `generatedInviteLink`, `actionError`, `actionSuccess`, `isSubmitting`.
     - Implement handlers: `handleInvite` (calls `orgService.inviteMember`, sets `generatedInviteLink = `${window.location.origin}/invite/${data.token}``, reloads invitations), `handleRoleChange` (calls `orgService.updateMemberRole`, updates state or sets `actionError`), `handleRemoveMember` (calls `orgService.removeMember`, removes from state or sets `actionError`), `handleRevokeInvitation` (calls `orgService.revokeInvitation`, removes from state or sets `actionError`).
     - Render Invite Member form + invite link copy box when `canManageOrg`, role `<Form.Select>` + Remove button in members table when `canManageOrg`, and Revoke button in pending invitations table when `canManageOrg`.
4. Run `npx jest app/routes/org/__tests__/org-settings.test.tsx app/routes/org/__tests__/org-members.test.tsx` and verify all pass.
5. Commit: `feat(org): protect OrgSettings and OrgMembers and add full member management UI`.

---

### Task 8: Playwright E2E Regression Suite Updates

- **Complexity:** `judgment`
- **Consumes:** All UI, service, and DB changes from Tasks 1–7.
- **Produces:** Updated `e2e/booking-to-book-dnd.spec.ts`, `e2e/user-management.spec.ts`, `e2e/org-management.spec.ts`, and `e2e/role-experience.spec.ts`.

#### Steps
1. **`e2e/booking-to-book-dnd.spec.ts`**:
   - Add test verifying a producer can add 2+ performers to the To Book drawer, reorder them (via Move Down/Up button and drag-and-drop), reload the page, and assert the persisted order is maintained.
2. **`e2e/user-management.spec.ts`**:
   - Update assertions so `'producer'` IS present in the role filter dropdown and the Change Role modal `<select>`.
   - Add test assigning `'producer'` to `TEST_EMAIL`, verifying the role badge updates in the table, and reverting back to `'performer'`.
3. **`e2e/org-management.spec.ts`**:
   - Verify `OrgMembers` displays real member email (not raw UUID), `producer-admin` can invite a member (and see generated `/invite/...` link) and revoke the invitation, and `producer-user` sees read-only members and Access Denied on `OrgSettings`.
4. **`e2e/role-experience.spec.ts`**:
   - Update `Producer-Only Experience` to assert the `Producer` navbar badge (replacing the broken `'Performer'` expectation), `Producer Access` on `/profile`, and access to `/shows/producing` + `/org/:id/members` + `/org/:id/settings`.
   - Expand E2E regression coverage for `admin`, `moderator`, `producer-user`, `performer`, and newly signed-up user (verifying default `Producer` role + default org).
5. Run typecheck (`npm run typecheck`) and full Jest suite (`npm test`) to confirm everything compiles and passes cleanly; run Playwright E2E specs if `.env.e2e` / local Supabase is configured, or report exact E2E execution status.
6. Commit: `test(e2e): update and expand role, org, user, and To Book E2E regression tests`.
