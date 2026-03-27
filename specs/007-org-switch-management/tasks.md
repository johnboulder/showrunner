# Tasks: Organization Switching & Management

**Input**: Design documents from `/specs/007-org-switch-management/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ui-contracts.md ✅, quickstart.md ✅
**Branch**: `007-org-switch-management`
**Tech Stack**: TypeScript 5 · React 19 · React Router 7 SSR · Supabase JS v2 · React Bootstrap 2 · Bootstrap 5 · Resend (NEW)

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel with other [P] tasks in the same phase (different files, no blocking dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Exact file paths are specified in every task description
- TDD is mandated by the project constitution — test tasks appear before implementation tasks in each story

---

## Phase 1: Setup

**Purpose**: Install the one new external dependency required by this feature.

- [X] T001 Install Resend email SDK and add `RESEND_API_KEY` and `VITE_APP_URL` to `.env.example`

**Checkpoint**: `resend` appears in `package.json` dependencies; `.env.example` has `RESEND_API_KEY` and `VITE_APP_URL` entries.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database function, service-layer additions, and context migration that every user story depends on. No US-phase work can begin until this phase is complete.

**⚠️ CRITICAL**: Complete all tasks in this phase before starting Phase 3+.

- [X] T002 Create `sql/17_get_user_id_by_email.sql`

- [X] T003 [P] Update `app/services/__tests__/org-service.test.ts` — add TDD tests for all new/modified `OrgService` methods: `getUserPreferences()`, `upsertUserPreferences(orgId)`, `getUserIdByEmail(email)`, `addExistingMember(orgId, userId, invitedBy)`, `resendInvitation(invitationId)` (verifies token UUID is regenerated, `expires_at` extended 7 days, status reset to `'pending'`), `getInvitationByToken(token)` (returns `OrgInvitation | null` without consuming the token; returns null for expired/revoked tokens); add test verifying `inviteMember()` rejects duplicate pending invites for same `(org_id, invited_email)`; ensure all new tests **fail** before implementation

- [X] T004 [P] Update `app/contexts/__tests__/org-context.test.tsx` — add TDD tests for `OrgContext` DB-persistence behavior: parallel fetch of orgs and preferences on auth change; active org resolved from DB preference if present and valid; fire-and-forget upsert on `setActiveOrg`; no `localStorage` references; ensure all new tests **fail** before implementation

- [X] T005 Extend `app/services/org-service.ts` — add `getUserPreferences()` (select from `user_preferences` for current user, returns `UserPreference | null`), `upsertUserPreferences(activeOrgId: string)` (upsert on `user_id` conflict), `getUserIdByEmail(email: string)` (calls `get_user_id_by_email` RPC, returns `string | null`), `addExistingMember(orgId, userId, invitedBy)` (inserts into `organization_members` with `producer-user` role), `getInvitationByToken(token: string)` (select from `org_invitations` by token, return `OrgInvitation | null`; does NOT consume the token or require authentication; returns null if not found, expired, or revoked), `resendInvitation(invitationId)` (generate a new `gen_random_uuid()` token, extend `expires_at` by 7 days from now, reset `status` to `'pending'`, update the row, return the updated invitation with the new token); modify `inviteMember()` to check for existing `status = 'pending'` row with same `(org_id, invited_email)` before inserting and throw an informative error if found — satisfies T003 tests

- [X] T006 Update `app/contexts/org-context.tsx` — remove the `STORAGE_KEY` constant and all `localStorage.getItem` / `localStorage.setItem` calls; on auth change, fetch `getUserOrganizations()` and `getUserPreferences()` in parallel via `Promise.all`; resolve `activeOrg` in one pass (use stored preference if valid, else `orgs[0]`); update `setActiveOrg` to update local state synchronously and fire `upsertUserPreferences` without `await` (fire-and-forget) — satisfies T004 tests

**Checkpoint**: All T003 and T004 tests now pass. `OrgContext` no longer references `localStorage`. New `OrgService` methods exist and are tested at 100% coverage.

---

## Phase 3: User Story 1 — Switch Active Organization (Priority: P1) 🎯 MVP

**Goal**: Users see their active org name in the nav bar and can switch orgs from a dropdown. Active org selection persists to the DB.

**Independent Test**: Log in as a user in two orgs → click org name in nav → select the other org → active org name updates → refresh page → correct org is still active.

- [X] T007 [P] [US1] Write TDD tests for `OrgSwitcher` core behavior in `app/components/__tests__/org-switcher.test.tsx` — covers: renders `null` when user has 0 orgs; renders `NavDropdown` trigger with active org name for 1+ orgs; dropdown lists all org names; clicking an org calls `setActiveOrg` with correct id; active org item is visually marked; selecting the active org does not call `setActiveOrg`; ensure all tests **fail** before implementation

- [X] T008 [US1] Update `app/components/org-switcher.tsx` — replace any plain-text fallback with `NavDropdown` for all cases (1 or more orgs); render each org as a `NavDropdown.Item` with the org name; visually mark the active org item (e.g., `active` prop or checkmark icon via `react-icons`); on item click call `setActiveOrg(org.id)` and navigate if needed; truncate the trigger label with CSS ellipsis for long org names — satisfies T007 tests

**Checkpoint**: T007 tests pass. A user with multiple orgs can switch active org from the nav bar. Active org persists to DB on switch (via updated `OrgContext`).

---

## Phase 4: User Story 2 — Access Org Management (Priority: P2)

**Goal**: Producer-admins see a visually distinct "Manage Organization" option in the org dropdown and can navigate to the org management page. Non-admins cannot see or reach it.

**Independent Test**: As `producer-admin` — "Manage Organization" option appears in dropdown and navigates to `/org/:orgId/members`. As `producer-user` — option is absent. Direct URL navigation as `producer-user` → redirected to `/` with notification.

- [X] T009 [P] [US2] Add tests to `app/components/__tests__/org-switcher.test.tsx` — add cases: `producer-admin` in active org → "Manage Organization" item is present and contains a `NavDropdown.Divider` before it; `producer-user` in active org → "Manage Organization" item is absent and no divider; clicking "Manage Organization" calls `navigate('/org/{orgId}/members')` — ensure tests **fail** before implementation

- [X] T010 [US2] Update `app/components/org-switcher.tsx` — import `useRole` context; derive current user's role in active org via `orgMemberships.find(m => m.orgId === activeOrg?.id)?.role`; when role is `'producer-admin'`, render a `NavDropdown.Divider` followed by a visually differentiated `NavDropdown.Item` labelled "Manage Organization" (distinct color or icon via `react-icons`); on click navigate to `/org/${activeOrg.id}/members` — satisfies T009 tests

- [X] T011 [P] [US2] Write TDD tests for the access-guard behavior on the org management page in `app/routes/org/__tests__/org-members.test.tsx` — covers: `producer-admin` for the org can load the page; `producer-user` for the org is redirected to `/` with a notification message; unauthenticated user is redirected; ensure tests **fail** before implementation

- [X] T012 [US2] Replace `app/routes/org/org-members.tsx` with a new management page shell — wrap with `ProtectedRoute` using `customAccessCheck={async () => { const { orgMemberships } = await roleService.getUserRoles(); return orgMemberships.some(m => m.orgId === orgId && m.role === 'producer-admin'); }}` where `orgId` comes from route params; set `redirectOnDenied="/"` and an `accessDeniedMessage`; render an empty main content area (populated in US3/US4 phases); add a page heading showing the org name — satisfies T011 tests

**Checkpoint**: T009 and T011 tests pass. The "Manage Organization" entry point is gated correctly. Non-admins are redirected with notification.

---

## Phase 5: User Story 3 — View and Manage Org User Roles (Priority: P3)

**Goal**: The org management page shows a unified list of confirmed members and pending invitees. Admins can change confirmed member roles (with last-admin guard) and can open a manage-invite prompt for pending entries.

**Independent Test**: Navigate to `/org/:orgId/members` as `producer-admin` → unified member+pending list loads → change a member's role → list updates without reload → click manage icon on pending invitee → manage-invite modal opens (not role assignment UI).

- [X] T013 [P] [US3] Write TDD tests for `MemberRow` in `app/routes/org/manage/components/__tests__/member-row.test.tsx` — covers: renders email and role badge; renders manage/edit icon button; clicking manage icon calls `onManage` callback with the member — ensure tests **fail** before implementation

- [X] T014 [P] [US3] Write TDD tests for `PendingInviteeRow` in `app/routes/org/manage/components/__tests__/pending-invitee-row.test.tsx` — covers: renders invited email; renders "Pending" status badge (visually distinct); renders manage icon; clicking manage icon calls `onManage` callback; does NOT render a role badge — ensure tests **fail** before implementation

- [X] T015 [P] [US3] Write TDD tests for `RoleAssignmentControl` in `app/routes/org/manage/components/__tests__/role-assignment-control.test.tsx` — covers: renders current role; presents `producer-user` and `producer-admin` options; submitting calls `onRoleChange` with new role; when `isLastAdmin` prop is true and demoting, blocks submission and shows explanatory message — ensure tests **fail** before implementation

- [X] T016 [P] [US3] Write TDD tests for `ManageInviteModal` in `app/routes/org/manage/components/__tests__/manage-invite-modal.test.tsx` — covers: renders invited email and expiry date; "Resend Invitation" button calls `onResend`; "Cancel Invitation" button calls `onRevoke`; when invitation is expired, expiry shown in expired state and only "Resend" is available — ensure tests **fail** before implementation

- [X] T017 [P] [US3] Write TDD tests for `MemberList` in `app/routes/org/manage/components/__tests__/member-list.test.tsx` — covers: renders `MemberRow` for each confirmed member; renders `PendingInviteeRow` for each pending invitee; empty state shown when no members or invitees — ensure tests **fail** before implementation

- [X] T018 [P] [US3] Create `app/routes/org/manage/components/member-row.tsx` — renders one confirmed `OrganizationMember`: email or name, role badge (`producer-admin` / `producer-user`), manage icon button (from `react-icons`) that calls `onManage(member)` prop callback — satisfies T013 tests

- [X] T019 [P] [US3] Create `app/routes/org/manage/components/pending-invitee-row.tsx` — renders one `OrgInvitation` with `status = 'pending'`: invited email, a visually distinct "Pending" `Badge` (Bootstrap), manage icon button that calls `onManage(invitation)` prop callback; no role badge — satisfies T014 tests

- [X] T020 [P] [US3] Create `app/routes/org/manage/components/role-assignment-control.tsx` — inline control showing current role in a Bootstrap `Form.Select` with `producer-user` and `producer-admin` options and a Save button; accepts `isLastAdmin: boolean` prop; when `isLastAdmin` is true and user selects demotion, shows an inline error and prevents the `onRoleChange` call — satisfies T015 tests

- [X] T021 [P] [US3] Create `app/routes/org/manage/components/manage-invite-modal.tsx` — Bootstrap `Modal` showing invited email and formatted expiry date; "Resend Invitation" and "Cancel Invitation" buttons calling `onResend` and `onRevoke` prop callbacks; when `isExpired` prop is true, show expiry in an "expired" text style and hide "Cancel Invitation" — satisfies T016 tests

- [X] T022 [US3] Create `app/routes/org/manage/components/member-list.tsx` — accepts `members: OrganizationMember[]`, `invitations: OrgInvitation[]`, `currentUserId: string` props; renders a Bootstrap `Table` with a `MemberRow` for each member and a `PendingInviteeRow` for each invitation; empty state row when both arrays are empty; passes `isLastAdmin` prop to `MemberRow` (true only when the member is `producer-admin` and there is exactly one `producer-admin` total) — satisfies T017 tests

- [X] T023 [US3] Write TDD tests for the `update-role` server action in `app/routes/org/__tests__/org-members.test.tsx` — covers: action reads `FormData` fields `memberId`, `role`, `orgId`; returns an access-denied error when the current user is not `producer-admin` for `orgId`; calls `orgService.updateMemberRole(memberId, role)` with correct args; catches the `check_last_admin_constraint` DB error and returns an informative string (not a thrown error); returns the updated member list on success — ensure all new tests **fail** before implementation

- [X] T024 [US3] Add `update-role` server `action` to `app/routes/org/org-members.tsx` — handles `FormData` with `memberId`, `role`, `orgId`; verifies the current user is `producer-admin` for `orgId`; calls `orgService.updateMemberRole(memberId, role)`; catches the DB `check_last_admin_constraint` error and returns an informative string error; on success re-fetches and returns the updated member list — satisfies T023 tests

- [X] T025 [US3] Write TDD tests for the `manage-invite` server action in `app/routes/org/__tests__/org-members.test.tsx` — covers: action reads `FormData` fields `invitationId`, `action` (`'resend'` or `'revoke'`), `orgId`; returns access-denied when current user is not `producer-admin`; for `'revoke'`: calls `orgService.revokeInvitation(invitationId)`; for `'resend'`: calls `orgService.resendInvitation(invitationId)` (which regenerates the token) then sends email via Resend using `import.meta.env.VITE_APP_URL`; returns updated invitation on success — ensure all new tests **fail** before implementation

- [X] T026 [US3] Add `manage-invite` server `action` to `app/routes/org/org-members.tsx` — handles `FormData` with `invitationId`, `action` (`'resend'` or `'revoke'`), `orgId`; verifies current user is `producer-admin`; for `revoke` calls `orgService.revokeInvitation(invitationId)`; for `resend` calls `orgService.resendInvitation(invitationId)` (returns updated invitation with new token UUID) then sends a fresh invitation email via Resend to the invitation's `invited_email` with the refreshed token link `${import.meta.env.VITE_APP_URL}/invite/${updatedInvitation.token}` — satisfies T025 tests

- [X] T027 [US3] Wire `MemberList`, `RoleAssignmentControl`, and `ManageInviteModal` into `app/routes/org/org-members.tsx` — add a `loader` that fetches `orgService.getOrgMembers(orgId)` and `orgService.getPendingInvitations(orgId)` in parallel; render `MemberList` with the loaded data; handle `onManage` for confirmed members (open `RoleAssignmentControl` inline or as modal, submits `update-role` action); handle `onManage` for pending invitees (open `ManageInviteModal`, submits `manage-invite` action); update list state optimistically on role change (no page reload)

**Checkpoint**: T013–T017 tests pass. T023 and T025 server action tests pass. Org management page shows unified list. Role changes persist immediately. Manage-invite modal opens for pending rows. Resend emails use `import.meta.env.VITE_APP_URL` and regenerated tokens.

---

## Phase 6: User Story 4 — Add User to Organization by Email (Priority: P4)

**Goal**: Producer-admins can add members by email. Existing accounts are added immediately. Unknown emails trigger a Resend invitation email with a 7-day token link. Pending invitees appear in the list.

**Independent Test**: Enter existing user's email → user appears as confirmed member immediately. Enter new email → invitation email sent (check Resend dashboard) → invitee appears with "Pending" badge. Clicking the token link as an unauthenticated user reaches a sign-up page and on account creation the user is added to the org.

- [X] T028 [P] [US4] Write TDD tests for `AddUserForm` in `app/routes/org/manage/components/__tests__/add-user-form.test.tsx` — covers: renders email input and submit button; client-side validation rejects empty and invalid-format emails; submitting a valid email calls `onSubmit(email)` callback; renders a `feedback` prop string as an inline message; input is cleared after successful submission — ensure all tests **fail** before implementation

- [X] T029 [P] [US4] Create `app/routes/org/manage/components/add-user-form.tsx` — Bootstrap `Form` with a single email `Form.Control` and a Submit `Button`; client-side email-format validation before submit; calls `onSubmit(email: string)` prop on valid submission; accepts `feedback?: string` prop rendered as a `Form.Text` or `Alert` below the input; clears input on successful submission (feedback without error) — satisfies T028 tests

- [X] T030 [US4] Write TDD tests for the `invite-member` server action in `app/routes/org/__tests__/org-members.test.tsx` — covers: action reads `FormData` fields `email` and `orgId`; returns access-denied when current user is not `producer-admin`; when email matches existing user: calls `orgService.addExistingMember` and returns new member data; when email has no account: calls `orgService.inviteMember` then sends Resend email; both email paths use `import.meta.env.VITE_APP_URL` (not `process.env`); duplicate existing member: returns informative feedback string (not a thrown error); duplicate pending invite: returns informative feedback string (not a thrown error) — ensure all new tests **fail** before implementation

- [X] T031 [US4] Add `invite-member` server `action` to `app/routes/org/org-members.tsx` — handles `FormData` with `email` and `orgId`; verifies current user is `producer-admin`; calls `orgService.getUserIdByEmail(email)` via RPC; if user exists → call `orgService.addExistingMember(orgId, userId, currentUserId)` → return new member data; if no user → call `orgService.inviteMember({ org_id: orgId, email, role: 'producer-user' })` → send invitation email via Resend containing `${import.meta.env.VITE_APP_URL}/invite/${token}`, org name, and inviting admin email → return new invitation data; on duplicate member or pending invite return informative feedback string (not a thrown error) — satisfies T030 tests

- [X] T032 [US4] Wire `AddUserForm` into `app/routes/org/org-members.tsx` — render `AddUserForm` above the `MemberList`; on `onSubmit`, submit the `invite-member` action; display returned `feedback` string in the form; on success, optimistically prepend the new member or pending invitee to the list without page reload

- [X] T033 [P] [US4] Write TDD tests for `accept-invite` unauthenticated extension in `app/routes/invite/__tests__/accept-invite.test.tsx` — covers: loader calls `orgService.getInvitationByToken(token)` for read-only validation; expired or not-found token renders an informative error page (no redirect); valid token + authenticated user: executes acceptance flow (consume token via existing `acceptInvitation`, redirect to app); valid token + unauthenticated user: renders `Auth` component from `@supabase/auth-ui-react` with token preserved in URL so loader re-runs on auth success — ensure all new tests **fail** before implementation

- [X] T034 [US4] Extend `app/routes/invite/accept-invite.tsx` for unauthenticated users — in the route `loader`, call `orgService.getInvitationByToken(token)` for read-only validation; if token is expired or not found render an informative error page with no redirect; if token is valid and user is **authenticated** execute the existing acceptance flow (consume token via `orgService.acceptInvitation(token)`, redirect to app); if token is valid and user is **unauthenticated**, render the `Auth` component from `@supabase/auth-ui-react` with the token preserved in the current URL so that on successful authentication the loader re-runs and consumes the token — satisfies T033 tests

**Checkpoint**: T028 and T033 tests pass. Producer-admins can add users by email via both the direct-add and invitation flows. The invite acceptance works for both existing and new users.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final verification, type safety, and documentation completeness.

- [X] T035 [P] Run TypeScript strict type-check across all touched files — `npx tsc --noEmit`; resolve any type errors introduced by new methods, props, or action return types

- [X] T036 [P] Run full lint pass — `npm run lint`; fix any ESLint violations in new and modified files

- [X] T037 Run full test suite — `npm test`; verify 100% unit test coverage on all new and modified service methods and components; confirm no regressions in existing tests

---

## Dependencies

```
Phase 1 (T001)
    └──► Phase 2 (T002–T006) — foundational service + context work
              └──► Phase 3 US1 (T007–T008) — OrgSwitcher core
                        └──► Phase 4 US2 (T009–T012) — Manage Org option + page shell
                                  ├──► Phase 5 US3 (T013–T027) — member list + role mgmt
                                  └──► Phase 6 US4 (T028–T034) — add user form + invites
                                            └──► Phase 7 (T035–T037) — polish
```

**Cross-story notes**:
- Phase 5 (US3) and Phase 6 (US4) **component creation tasks** can be interleaved — T013–T022 (components/tests) and T028–T029 (AddUserForm test + impl) touch independent files
- **⚠️ Wiring tasks T027 and T032 MUST be strictly sequential** — both modify `app/routes/org/org-members.tsx`; execute T027 fully before starting T032
- T013–T021 within Phase 5 are individually parallelizable (all different files)
- T003 and T004 within Phase 2 are parallelizable (different test files)
- T033 (accept-invite tests) is parallelizable with T030–T032 — it modifies a different file (`app/routes/invite/__tests__/accept-invite.test.tsx`)

---

## Parallel Execution Guide

### Phase 2 — two streams after T002

| Stream A | Stream B |
|----------|----------|
| T003 (org-service tests) | T004 (org-context tests) |
| T005 (org-service impl) | T006 (org-context impl) |

### Phase 5 — five parallel test slots, then five parallel component slots, then sequential action tasks

| Parallel (tests) | Parallel (components) | Sequential (actions + wiring) |
|------------------|-----------------------|-------------------------------|
| T013, T014, T015, T016, T017 | T018, T019, T020, T021 (then T022 after) | T023 → T024 → T025 → T026 → T027 |

### Phase 6 — parallel component track + sequential action/wiring track

| Parallel (T033 independent) | Sequential |
|-----------------------------|-----------|
| T028, T029 (AddUserForm test+impl) | T030 → T031 → T032 |
| T033 (accept-invite tests) can run alongside T030–T032 | T034 must follow T033 |

---

## Implementation Strategy (MVP First)

| MVP (US1 alone) | Incremental add |
|-----------------|-----------------|
| Phase 1 + Phase 2 + Phase 3 | Add US2 → US3 → US4 in order |
| Delivers: org switching in nav bar with DB persistence | Delivers: org management access → role management → user invitations |
| Independently deployable | Each story is independently testable |

**Suggested MVP scope**: Complete Phases 1–3 for a shippable increment. US2–US4 can follow in subsequent iterations.

---

## Task Count Summary

| Phase | Tasks | Stories |
|-------|-------|---------|
| Phase 1: Setup | 1 | — |
| Phase 2: Foundational | 5 | — |
| Phase 3: US1 Switch Active Org | 2 | US1 (P1) |
| Phase 4: US2 Access Org Management | 4 | US2 (P2) |
| Phase 5: US3 View & Manage Roles | 15 | US3 (P3) |
| Phase 6: US4 Add User by Email | 7 | US4 (P4) |
| Phase 7: Polish | 3 | — |
| **Total** | **37** | **4 stories** |

**Parallel opportunities**: 14 tasks marked `[P]` across all phases.
