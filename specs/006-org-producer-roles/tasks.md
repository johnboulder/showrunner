# Tasks: Organization-Based Producer Roles & Shows Navigation

**Input**: Design documents from `/specs/006-org-producer-roles/`
**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: Included — TDD mandated by project constitution (Principle VII). Write tests first, ensure they fail, then implement.

**Organization**: Tasks are grouped by user story. US7 (Dual Role Support) is merged into Phase 2 (Foundational) and Phase 3 (US1) since org membership IS the dual-role mechanism.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Database migrations, type definitions, and project scaffolding

- [X] T001 Create organizations SQL migration with tables (organizations, organization_members, org_invitations, user_preferences), SECURITY DEFINER functions (get_user_org_ids, get_user_org_role, check_last_admin_constraint), RLS policies, and indexes in sql/13_organizations.sql
- [X] T002 [P] Create performer contact log SQL migration with table, indexes (show_instance_id/performer_id/created_at DESC), and RLS policies in sql/14_performer_contact_log.sql
- [X] T003 Create producer-to-organizations data migration script: create default orgs for existing producers, assign shows to orgs, rename user_id to created_by on shows and show_instances, update user_roles CHECK constraint in sql/15_migrate_producers_to_orgs.sql
- [X] T004 [P] Create Supabase migration files mirroring sql/ scripts in supabase/migrations/20260320000000_organizations.sql, supabase/migrations/20260320010000_performer_contact_log.sql, supabase/migrations/20260320020000_migrate_producers_to_orgs.sql
- [X] T005 [P] Create TypeScript type definitions (Organization, OrganizationMember, OrgInvitation, OrgRole, GlobalRole, UserRoleSet, PerformerContactLog, PerformerContactSummary, UserPreference) in app/types/org-types.ts

---

## Phase 2: Foundational — Role System Multi-Role Support (Blocking)

**Purpose**: Update the role system to support multiple simultaneous roles (global + org-scoped). This phase implements the core of **User Story 7 (Dual Role Support)**.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete. Every downstream feature depends on the updated role system.

- [X] T006 Write tests for multi-role getUserRoles(), hasOrgRole(), isOrgMember(), isOrgAdmin() in app/services/__tests__/role-service.test.ts
- [X] T007 Update role-service.ts: replace single-role model with UserRoleSet, add GlobalRole/OrgRole types, implement getUserRoles() querying both user_roles and organization_members, add hasOrgRole(), isOrgMember(), isOrgAdmin() methods in app/services/role-service.ts
- [X] T008 Write tests for multi-role RoleProvider exposing isProducer (any org membership), isPerformer, isAdmin, isModerator, orgMemberships array in app/contexts/__tests__/role-context.test.tsx
- [X] T009 Update RoleProvider to use getUserRoles() returning UserRoleSet, expose multi-role booleans and orgMemberships via useRole() hook in app/contexts/role-context.tsx

**Checkpoint**: Role system supports dual roles. `useRole()` returns `isProducer`, `isPerformer`, `isAdmin`, `isModerator`, and `orgMemberships`. Foundation ready for user story implementation.

---

## Phase 3: User Story 1 — Organization Creation and Producer Management (Priority: P1) 🎯 MVP

**Goal**: Producers can create organizations, invite members via email, manage membership and roles. Shows are scoped to organizations. An org switcher lets users switch active org context. Also completes US7 by wiring org membership as the producer role mechanism.

**Independent Test**: Create an organization, invite a producer, accept the invitation, verify org membership and role assignment, switch active org via the switcher, verify shows filter to the active org.

### Tests for User Story 1

> **Write these tests FIRST, ensure they FAIL before implementation**

- [X] T010 [P] [US1] Write tests for org CRUD (createOrganization, getUserOrganizations, getOrganization, updateOrganization, archiveOrganization) in app/services/__tests__/org-service.test.ts
- [X] T011 [P] [US1] Write tests for org membership (getOrgMembers, updateMemberRole, removeMember, last-admin guard) in app/services/__tests__/org-service.test.ts
- [X] T012 [P] [US1] Write tests for org invitations (inviteMember, getPendingInvitations, revokeInvitation, acceptInvitation) in app/services/__tests__/org-service.test.ts
- [X] T013 [P] [US1] Write tests for OrgProvider (active org state, setActiveOrg, localStorage sync, org list) in app/contexts/__tests__/org-context.test.tsx
- [X] T014 [P] [US1] Write tests for org-scoped getShows(orgId) and createShow with org_id in app/services/__tests__/shows-service.test.ts
- [X] T015 [P] [US1] Write tests for org-switcher component (dropdown rendering, org selection, active org display) in app/components/__tests__/org-switcher.test.tsx
- [X] T016 [P] [US1] Write tests for org-settings page (view/edit name and description, archive org) in app/routes/org/__tests__/org-settings.test.tsx
- [X] T017 [P] [US1] Write tests for org-members page (list members, change roles, remove members, pending invites) in app/routes/org/__tests__/org-members.test.tsx
- [X] T018 [P] [US1] Write tests for accept-invite page (valid token acceptance, expired/revoked token handling) in app/routes/invite/__tests__/accept-invite.test.tsx

### Implementation for User Story 1

- [X] T019 [US1] Implement org-service.ts with createOrganization, getUserOrganizations, getOrganization, updateOrganization, archiveOrganization, restoreOrganization in app/services/org-service.ts
- [X] T020 [US1] Implement org membership methods (getOrgMembers, updateMemberRole, removeMember) in app/services/org-service.ts
- [X] T021 [US1] Implement org invitation methods (inviteMember, getPendingInvitations, revokeInvitation, acceptInvitation) in app/services/org-service.ts
- [X] T022 [US1] Implement OrgProvider context with active org state, localStorage persistence, setActiveOrg, user_preferences DB sync in app/contexts/org-context.tsx
- [X] T023 [US1] Update shows-service.ts: modify Show/ShowInstance interfaces (org_id, created_by), update getShows(orgId) to accept org filter, update createShow to require org_id in app/services/shows-service.ts
- [X] T024 [US1] Implement org-switcher dropdown component using React Bootstrap NavDropdown in app/components/org-switcher.tsx
- [X] T025 [US1] Update nav-bar.tsx to include org-switcher component in upper-right nav area in app/components/nav-bar.tsx
- [X] T026 [US1] Write tests for updated nav-bar with org switcher integration in app/components/__tests__/nav-bar.test.tsx
- [X] T027 [US1] Implement org-settings page (view/edit organization name and description, soft-archive button for producer-admins) in app/routes/org/org-settings.tsx
- [X] T028 [US1] Implement org-members page (member list with roles, role change controls, remove button, invitation form, pending invites list) in app/routes/org/org-members.tsx
- [X] T029 [US1] Implement accept-invite page (token validation, auto-join to org, redirect to org dashboard) in app/routes/invite/accept-invite.tsx
- [X] T030 [US1] Update routes.ts to add /org/:orgId/settings, /org/:orgId/members, and /invite/:token routes in app/routes.ts

**Checkpoint**: Organizations are fully functional. Users can create orgs, invite members, manage roles, and switch between orgs. Shows are org-scoped. US1 and US7 are deliverable as MVP.

---

## Phase 4: User Story 2 — Shows Navigation Split: Producing vs. Performing (Priority: P2)

**Goal**: The /shows route becomes a landing page with two cards (Producing and Performing). /shows/producing renders the existing shows management interface filtered by active org. /shows/performing shows a Coming Soon placeholder.

**Independent Test**: Navigate to /shows and verify both cards appear. Click Producing → loads shows list at /shows/producing. Click Performing → loads placeholder at /shows/performing. Direct navigation to /shows/producing works.

**Dependencies**: Requires Phase 3 (US1) for org-scoped show filtering on /shows/producing.

### Tests for User Story 2

> **Write these tests FIRST, ensure they FAIL before implementation**

- [X] T031 [P] [US2] Write tests for shows landing page (two cards rendered, links to /shows/producing and /shows/performing) in app/routes/shows/__tests__/shows.test.tsx
- [X] T032 [P] [US2] Write tests for shows-producing page (shows list renders, filters by active org context) in app/routes/shows/__tests__/shows-producing.test.tsx
- [X] T033 [P] [US2] Write tests for shows-performing placeholder page (heading, "Coming Soon" message) in app/routes/shows/__tests__/shows-performing.test.tsx

### Implementation for User Story 2

- [X] T034 [US2] Refactor shows.tsx into a landing page with two Bootstrap cards linking to /shows/producing and /shows/performing in app/routes/shows/shows.tsx
- [X] T035 [US2] Create shows-producing.tsx by migrating existing shows list and create-show functionality from shows.tsx, filtered by active org from OrgProvider in app/routes/shows/shows-producing.tsx
- [X] T036 [US2] Create shows-performing.tsx with heading and "Coming Soon" placeholder content in app/routes/shows/shows-performing.tsx
- [X] T037 [US2] Update routes.ts to add /shows/producing and /shows/performing routes in app/routes.ts

**Checkpoint**: /shows landing page works with both cards. /shows/producing shows org-scoped shows. /shows/performing shows placeholder. US2 is independently testable.

---

## Phase 5: User Story 3 — Role-Aware Navigation Menu (Priority: P2)

**Goal**: The nav menu adapts based on user roles. Dual-role users see a dropdown on Shows with Producing/Performing options. Single-role users navigate directly to their relevant sub-page.

**Independent Test**: Log in as dual-role user → hover Shows → dropdown with both options. Log in as producer-only → click Shows → goes to /shows/producing. Log in as performer-only → click Shows → goes to /shows/performing.

**Dependencies**: Requires Phase 2 (multi-role context) and Phase 4 (US2) for the routes to exist.

### Tests for User Story 3

- [X] T038 [US3] Write tests for role-aware Shows nav link (dropdown for dual-role, direct link for single-role, landing page for no-role) in app/components/__tests__/nav-bar.test.tsx

### Implementation for User Story 3

- [X] T039 [US3] Update nav-bar.tsx Shows link: render NavDropdown with Producing/Performing items for dual-role users, direct Nav.Link to /shows/producing or /shows/performing for single-role users in app/components/nav-bar.tsx

**Checkpoint**: Nav menu correctly adapts for all role combinations (dual-role dropdown, producer-only direct, performer-only direct, admin/no-role landing page). US3 is independently testable.

---

## Phase 6: User Story 4 — Performer Confirmation Status on Show Instance Card (Priority: P3)

**Goal**: Each performer on a show instance card displays a visual confirmation status indicator mapped from booking_status: Pending (orange), Confirmed (green check), Unavailable (red X for declined/cancelled).

**Independent Test**: View a show instance card with performers in different booking statuses. Verify correct colored icon and label appears next to each performer.

**Dependencies**: Requires Phase 2 (Foundational). Independent of US1/US2/US3 — operates on existing show_instance_performers.booking_status.

### Tests for User Story 4

- [X] T040 [P] [US4] Write tests for performer-status-badge component (pending→orange, confirmed→green, declined→red, cancelled→red, renders correct icon and label) in app/routes/shows/manage/components/__tests__/performer-status-badge.test.tsx
- [X] T041 [P] [US4] Write tests for show-instance-card displaying status badges next to each performer in app/routes/shows/manage/components/__tests__/show-instance-card.test.tsx

### Implementation for User Story 4

- [X] T042 [US4] Create performer-status-badge.tsx with booking_status-to-indicator mapping using react-icons and Bootstrap badge colors in app/routes/shows/manage/components/performer-status-badge.tsx
- [X] T043 [US4] Update show-instance-card.tsx to render PerformerStatusBadge next to each performer in the EditableList in app/routes/shows/manage/components/show-instance-card.tsx

**Checkpoint**: Show instance card displays colored confirmation status indicators for all performers. US4 is independently testable.

---

## Phase 7: User Story 5 — Performer Contact Tracking on Show Instance Card (Priority: P3)

**Goal**: Each performer on a show instance card shows whether they have been contacted, the method (email/sms), and when they were last contacted.

**Independent Test**: View a show instance card. Performers with contact log entries display "Contacted" with method and timestamp. Performers without entries display "Not Contacted".

**Dependencies**: Requires Phase 1 (performer_contact_log table) and Phase 6 (US4) for card layout.

### Tests for User Story 5

- [X] T044 [P] [US5] Write tests for contact-log-service (createContactLog, getContactLogs, getContactSummaries, sendConfirmationRequest) in app/services/__tests__/contact-log-service.test.ts
- [X] T045 [P] [US5] Write tests for contact tracking display on show-instance-card (contacted vs not-contacted indicators, method, timestamp) in app/routes/shows/manage/components/__tests__/show-instance-card.test.tsx

### Implementation for User Story 5

- [X] T046 [US5] Implement contact-log-service.ts with createContactLog, getContactLogs, getContactSummaries, sendConfirmationRequest methods in app/services/contact-log-service.ts
- [X] T047 [US5] Update manage-shows.tsx to load contact summaries via getContactSummaries and pass to show-instance-card in app/routes/shows/manage/manage-shows.tsx
- [X] T048 [US5] Update show-instance-card.tsx to display contact tracking indicator (Contacted/Not Contacted, method, last contact time) per performer in app/routes/shows/manage/components/show-instance-card.tsx

**Checkpoint**: Show instance card displays contact tracking status for all performers. US5 is independently testable.

---

## Phase 8: User Story 6 — Send Confirmation Request Button (Priority: P3)

**Goal**: Each performer entry on the show instance card includes a "Send Confirmation" / "Resend Confirmation" button that records a confirmation request in the contact log and updates the UI.

**Independent Test**: Click "Send Confirmation" for a performer → contact log entry created, UI updates to show "Contacted" and button changes to "Resend Confirmation" with timestamp.

**Dependencies**: Requires Phase 7 (US5) for contact-log-service and contact tracking display.

### Tests for User Story 6

- [X] T049 [US6] Write tests for Send Confirmation button (click records contact log, button label toggles to "Resend Confirmation", shows last sent timestamp, success notification) in app/routes/shows/manage/components/__tests__/show-instance-card.test.tsx

### Implementation for User Story 6

- [X] T050 [US6] Update show-instance-card.tsx to add "Send Confirmation" / "Resend Confirmation" button per performer, wired to sendConfirmationRequest from contact-log-service, with success toast notification in app/routes/shows/manage/components/show-instance-card.tsx

**Checkpoint**: Producers can record confirmation requests with one click. Button label and contact status update in real-time. US6 is independently testable.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Final validation, cleanup, and cross-cutting improvements

- [X] T051 [P] Run full test suite (`npm test`) and verify all tests pass
- [X] T052 [P] Run linter (`npm run lint`) and fix any issues
- [X] T053 Verify SQL migration sequence (13→14→15) applies cleanly on fresh local Supabase via `npx supabase db reset`
- [X] T054 Run quickstart.md verification checklist (all 12 items)
- [X] T055 Verify existing shows remain accessible after producer-to-org migration

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup: SQL + Types)
    ↓
Phase 2 (Foundational: Role System)
    ↓
    ├──→ Phase 3 (US1: Orgs + Dual Roles) ──→ Phase 4 (US2: Nav Split) ──→ Phase 5 (US3: Role-Aware Nav)
    │
    └──→ Phase 6 (US4: Status Badges) ──→ Phase 7 (US5: Contact Tracking) ──→ Phase 8 (US6: Send Button)
    
All ──→ Phase 9 (Polish)
```

### User Story Dependencies

- **US1 + US7 (P1)**: Can start after Foundational (Phase 2). No dependencies on other stories. **This is the MVP.**
- **US2 (P2)**: Depends on US1 — /shows/producing requires org-scoped show filtering
- **US3 (P2)**: Depends on US2 — role-aware nav references the /shows/producing and /shows/performing routes
- **US4 (P3)**: Can start after Foundational (Phase 2) — independent of US1/US2/US3, uses existing booking_status data
- **US5 (P3)**: Depends on US4 — extends the card layout with contact tracking
- **US6 (P3)**: Depends on US5 — uses contact-log-service for the Send button

### Parallel Opportunities

Two independent tracks can run in parallel after Phase 2:

- **Track A**: US1 → US2 → US3 (Organization + Navigation)
- **Track B**: US4 → US5 → US6 (Show Instance Card Enhancements)

### Within Each User Story

1. Tests MUST be written and FAIL before implementation
2. Types/models before services
3. Services before routes/components
4. Core implementation before integration
5. Story complete before moving to next priority

---

## Parallel Examples

### After Phase 2 completes — Two tracks launch simultaneously

```
Track A (Organization + Navigation):
  T010, T011, T012, T013, T014, T015, T016, T017, T018  (all US1 tests in parallel)
  Then: T019 → T020 → T021 → T022 → T023 → T024...

Track B (Show Instance Card):
  T040, T041  (US4 tests in parallel)
  Then: T042 → T043
```

### Within US1 — Parallel test writing

```
All 9 test tasks (T010-T018) can run in parallel since they target different files.
```

### Within US2 — Parallel test writing

```
T031, T032, T033 can run in parallel (3 different test files).
```

---

## Implementation Strategy

### MVP First (US1 + US7 Only)

1. Complete Phase 1: Setup (SQL migrations + types)
2. Complete Phase 2: Foundational (multi-role system)
3. Complete Phase 3: US1 (organizations, invitations, org switcher)
4. **STOP and VALIDATE**: Test organization creation, invitation flow, org switching, show filtering
5. Deploy/demo — producers can create orgs and manage shows within them

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 + US7 → Test → Deploy/Demo (**MVP!**)
3. Add US2 → Test → Deploy/Demo (shows nav split)
4. Add US3 → Test → Deploy/Demo (role-aware nav)
5. Add US4 → Test → Deploy/Demo (confirmation status badges)
6. Add US5 → Test → Deploy/Demo (contact tracking)
7. Add US6 → Test → Deploy/Demo (send confirmation button)
8. Polish → Final validation

### Two-Track Parallel Strategy

1. Complete Setup + Foundational together
2. Once Foundational is done:
   - **Track A**: US1 → US2 → US3 (org + navigation chain)
   - **Track B**: US4 → US5 → US6 (card enhancement chain)
3. Both tracks converge in Phase 9 (Polish)

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- [Story] label maps task to specific user story for traceability
- US7 (Dual Role Support) is split across Phase 2 (role system) and Phase 3 (US1 org membership)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- The "completed" booking status is intentionally NOT mapped to a confirmation indicator per spec clarification
