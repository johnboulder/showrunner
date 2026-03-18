# Tasks: Show Instance Performer Timing & Page Cleanup

**Input**: Design documents from `/specs/005-performer-timing-cleanup/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

---

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Tests are included per the constitution's mandatory TDD requirement

---

## Phase 1: Setup

**Purpose**: Database schema change needed by US1

- [X] T001 Create `supabase/migrations/20260318020000_add_performance_time.sql` — `ALTER TABLE public.show_instance_performers ADD COLUMN IF NOT EXISTS performance_time TEXT DEFAULT '8m'`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: TypeScript interface change required before any US1 component work can compile

**⚠️ CRITICAL**: US1 implementation cannot begin until T003 is complete — all component and service changes depend on the `performance_time` type existing in `ShowInstancePerformer`

> **Note on Phase 1 → Phase 2 ordering**: T001 (SQL migration file) and T002–T003 (TypeScript types) have no hard technical dependency — the migration file is inert until `supabase db push`. Recommended sequence: create T001 first so the schema and its corresponding types are committed together as a logical unit.

- [X] T002 [P] Write a failing Jest test in `app/services/__tests__/shows-service.test.ts` asserting that `addPerformerToShowInstance` forwards a `performance_time` value in the Supabase insert call (verify via mock spy on the Supabase client)
- [X] T003 Add `performance_time?: string` to `ShowInstancePerformer` interface and `CreateShowInstancePerformerData` in `app/services/shows-service.ts` — T002 must pass after this

**Checkpoint**: Foundation ready — US1/US2/US3 phases can now begin in parallel

---

## Phase 3: User Story 1 — Assign and Track Performer Run Times (Priority: P1) 🎯 MVP

**Goal**: Each performer slot shows an editable time input; a live total runtime is displayed at the bottom of the performer list. New performers default to `8m`. Total shows `0h` when no performers.

**Independent Test**: Open a show instance card, add performers with varying time values, verify total runtime updates correctly with no page reload. Add three performers at `20m` each and verify total shows `1h`.

### Tests for User Story 1 (TDD — write first, verify they FAIL before implementing)

- [X] T004 [P] [US1] Write unit tests for `parsePerformanceTime` and `formatTotalRuntime` in `app/routes/shows/manage/utils/__tests__/performance-time.test.ts` — cover valid inputs (`"8m"→8`, `"1h"→60`, `"90m"→90`), edge cases (`""→0`, `"abc"→0`, `"1.5h"→0`, `"-5m"→0`), and format outputs (`0→"0h"`, `60→"1h"`, `90→"1h 30m"`)
- [X] T005 [P] [US1] Write failing RTL tests in `app/routes/shows/manage/components/__tests__/editable-list.test.tsx` asserting: (a) a time input renders per row when `times` prop supplied, (b) `onTimesChange` fires with updated array when a time input changes, (c) total runtime footer displays the sum using `formatTotalRuntime`, (d) `times` length always equals `items` length, (e) when a time input is blurred with an invalid value (e.g., `"abc"`), the input reverts to the previous valid value (not `"8m"`) and `onTimesChange` is not called with the invalid entry
- [X] T006 [P] [US1] Write failing tests in `app/routes/shows/manage/__tests__/manage-shows-user-event.test.tsx` asserting: (a) adding a performer sets their `performance_time` to `"8m"` in state, (b) time changes propagate through `handleInstanceTimesChange`, (c) save call includes `performance_time` for both new and existing performers

### Implementation for User Story 1

- [X] T007 [US1] Create `app/routes/shows/manage/utils/performance-time.ts` implementing `parsePerformanceTime(value: string): number` and `formatTotalRuntime(totalMinutes: number): string` per the contracts in `contracts/component-contracts.md` — T004 must pass after this
- [X] T008 [US1] Add `times: string[]` and `onTimesChange: (times: string[]) => void` props to `EditableList` in `app/routes/shows/manage/components/editable-list.tsx`; render a time text input alongside each performer row that fires `onTimesChange` with the updated parallel array on change
- [X] T009 [US1] Add total runtime footer to `EditableList` in `app/routes/shows/manage/components/editable-list.tsx` using `formatTotalRuntime(sum of parsePerformanceTime for all times)` — displays `"0h"` when `times` is empty — T005 must pass after T008 + T009
- [X] T009a [US1] Add per-row "last valid value" tracking to `EditableList` in `app/routes/shows/manage/components/editable-list.tsx`: on blur, if `parsePerformanceTime(currentValue) === 0` and `currentValue !== ""`, revert the input to the last known valid value (not `"8m"`) without calling `onTimesChange` — covers the spec edge case "input should reject or revert to previous valid value" (FR-002)
- [X] T010 [US1] Update `ShowInstanceCard` in `app/routes/shows/manage/components/show-instance-card.tsx` to accept `listTimes: string[]` and `onListTimesChange: (times: string[]) => void` props and pass them through to `EditableList`
- [X] T011 [US1] Add `handleInstanceTimesChange(instanceId: string, times: string[]): void` to `manage-shows.tsx` that updates `performance_time` on each `instancePerformers[instanceId]` entry in parallel with the incoming `times` array; also call `handleInstanceDirtyChange(instanceId, true)` to mark the instance dirty whenever any time differs from the saved state; wire as `onListTimesChange` prop on `ShowInstanceCard`
- [X] T012 [US1] Update `handleInstanceListChange` in `manage-shows.tsx` so that when a new temporary performer object is created (no existing match), `performance_time` is set to `'8m'`
- [X] T013 [US1] Update `handleInstanceSave` in `manage-shows.tsx`: (a) pass `performance_time` from `instancePerformers` state in `addPerformerToShowInstance` calls for new performers; (b) for existing performers, detect a changed `performance_time` by comparing against `savedInstancePerformers` and call a dedicated `updateShowInstancePerformer(id, { performance_time })` when it differs (separate from the position-change update path) — T006 must pass after T011–T013

**Checkpoint**: User Story 1 is fully functional — performer time inputs work, total runtime is live, `8m` default applies, `0h` shows for empty list, data persists through save/reload

---

## Phase 4: User Story 2 — Discard Unsaved Changes (Priority: P2)

**Goal**: A "Discard Changes" button appears alongside "Save Changes" whenever a card has unsaved modifications. Clicking it restores the card to the last saved state in a single click, without a page reload.

**Independent Test**: Add a performer to a card, verify both buttons appear, click "Discard Changes", verify the newly added performer is gone and the card matches the last saved state.

### Tests for User Story 2 (TDD — write first, verify they FAIL before implementing)

- [X] T014 [P] [US2] Write failing RTL tests in `app/routes/shows/manage/components/__tests__/show-instance-card.test.tsx` asserting: (a) no "Discard Changes" button when `isDirty` is false, (b) "Discard Changes" button appears when `isDirty` is true, (c) clicking "Discard Changes" calls `onDiscard`, (d) both "Save Changes" and "Discard Changes" appear side-by-side when `isDirty` is true, (e) when `isDirty` is false the `onDiscard` prop is not rendered into a clickable element (guard for US2-AC4)
- [X] T015 [P] [US2] Write failing tests in `app/routes/shows/manage/__tests__/manage-shows-user-event.test.tsx` asserting: (a) after a performer is added and "Discard Changes" clicked, `instancePerformers` state reverts to `savedInstancePerformers` and the instance is removed from `dirtyInstances`; (b) after a `performance_time` value is changed and "Discard Changes" clicked, the time field reverts to the previously saved value (covers US2-AC3)

### Implementation for User Story 2

- [X] T016 [US2] Add `onDiscard: () => void` prop to `ShowInstanceCard` in `app/routes/shows/manage/components/show-instance-card.tsx`; render a "Discard Changes" `Button` variant `outline-secondary` beside the existing "Save Changes" button when `isDirty` is true — T014 must pass after this
- [X] T017 [US2] Implement `handleDiscard(instanceId: string)` in `manage-shows.tsx` that resets `instancePerformers[instanceId]` to `savedInstancePerformers[instanceId]` and deletes `instanceId` from `dirtyInstances`; wire as `onDiscard` prop on `ShowInstanceCard` — T015 must pass after this

**Checkpoint**: User Stories 1 and 2 are both independently functional and testable

---

## Phase 5: User Story 3 — Simplified Navigation (Priority: P3) *(can run in parallel with Phase 3/4 — independent of US1 and US2)*

**Goal**: Schedule, Contacts, and Performers pages are removed along with all orphaned routes, navigation links, services, and components.

**Independent Test**: Verify no nav links to the removed pages exist; navigate directly to `/schedule`, `/contacts`, `/performers` and confirm a not-found response; confirm `npm test` passes with zero failures.

### Tests for User Story 3 (TDD — write first, verify they FAIL before implementing)

- [X] T018 [P] [US3] Update `app/components/__tests__/nav-bar.test.tsx` to assert that no element with text "Schedule", "Contacts", or "Performers" appears in the rendered nav bar — these assertions must fail before T025

### Implementation for User Story 3

- [X] T019 [US3] Remove the `/schedule`, `/contacts`, and `/performers` route entries from `app/routes.ts` (do this before deleting files to avoid dangling import errors)
- [X] T020 [P] [US3] Remove the Schedule, Contacts, and Performers `Nav.Link` entries from `app/components/nav-bar.tsx` — T018 must pass after this
- [X] T021 [P] [US3] Delete `app/routes/schedule.tsx` and any test files in `app/routes/__tests__/` that test the schedule route
- [X] T022 [P] [US3] Delete `app/routes/contacts.tsx` and any test files in `app/routes/__tests__/` that test the contacts route
- [X] T023 [P] [US3] Delete `app/routes/performers.tsx` and any test files in `app/routes/__tests__/` that test the performers route
- [X] T024 [P] [US3] Delete `app/services/calendar-service.ts` and `app/services/__tests__/calendar-service.test.ts`
- [X] T025 [P] [US3] Delete `app/services/contacts-service.ts` and `app/services/__tests__/contacts-service.test.ts`
- [X] T026 [P] [US3] Delete `app/components/calendar-event-card.tsx` and `app/components/__tests__/calendar-event-card.test.tsx`
- [X] T027 [P] [US3] Delete `app/components/performer-profile-card.tsx` and `app/components/__tests__/performer-profile-card.test.tsx`
- [X] T028 [P] [US3] Delete `app/components/contact-card.tsx` and `app/components/__tests__/contact-card.test.tsx`

**Checkpoint**: All three user stories are independently functional; no orphaned navigation links, routes, services, or components remain

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final validation and quickstart verification

- [X] T029 Run `npm test` from repo root and confirm all tests pass with 0 failures and 0 orphaned test references
- [X] T030 [P] Verify `npm run lint` passes with 0 TypeScript or ESLint errors across all modified and new files
- [ ] T031 Walk through the `quickstart.md` manual test scenarios against the running application (`npm run dev`) to confirm all acceptance scenarios from spec.md are met
- [ ] T032 Run `npm test -- --coverage` and confirm 100% line/branch coverage for all files new or modified in this feature: `performance-time.ts`, `editable-list.tsx`, `show-instance-card.tsx`, `manage-shows.tsx`, `shows-service.ts`, `nav-bar.tsx` — fail the feature if any target file is below 100% branch coverage
- [X] T033 [US3] Write and run a smoke test in `app/routes/__tests__/` that renders the app `RouterProvider` with the updated `routes.ts` and asserts that navigating to `/schedule`, `/contacts`, and `/performers` does not crash the app and shows a not-found or root-redirect response (covers SC-005 / US3-AC2 automated)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 (migration created first, then types updated)
- **US1 (Phase 3)**: Depends on Phase 2 completion (needs `performance_time` type) — BLOCKS T008–T013
- **US2 (Phase 4)**: Depends on Phase 2 completion only; can run in parallel with US1 after Phase 2
- **US3 (Phase 5)**: Independent of US1 and US2; can proceed after Phase 1 Setup
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: Needs Phase 2 (shows-service types). No dependency on US2/US3.
- **US2 (P2)**: Needs Phase 2 (compile). No dependency on US1/US3 — independently testable though times also revert on discard once US1 is integrated.
- **US3 (P3)**: No dependency on US1 or US2. Can start after Phase 1 Setup (T019 needs nothing, T020–T028 just need T019 done first).

### Within US3 (ordering matters for deletions)

1. T019 — remove routes.ts entries **first** (avoids dangling import errors when files are deleted)
2. T020–T023 [P] — nav-bar update and route file deletions can then proceed in parallel
3. T024–T028 [P] — service/component deletions can all proceed in parallel

---

## Parallel Execution Examples

### US1 Tests (write all failing tests together before any implementation)

```text
T004 — utils/__tests__/performance-time.test.ts
T005 — components/__tests__/editable-list.test.tsx
T006 — __tests__/manage-shows-user-event.test.tsx
```

### US1 Core Implementation (after tests are written)

```text
T007 — performance-time.ts (utils, no component deps)
T008 → T009 — editable-list.tsx (sequential within file)
T010 — show-instance-card.tsx (independent of editable-list changes)
```

### US3 File Deletions (after T019)

```text
T020 — nav-bar.tsx
T021 — routes/schedule.tsx
T022 — routes/contacts.tsx
T023 — routes/performers.tsx
T024 — calendar-service.ts + test
T025 — contacts-service.ts + test
T026 — calendar-event-card.tsx + test
T027 — performer-profile-card.tsx + test
T028 — contact-card.tsx + test
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (DB migration)
2. Complete Phase 2: Foundational (shows-service types)
3. Complete Phase 3: User Story 1 (timing inputs + total runtime)
4. **STOP and VALIDATE**: Total runtime works, `8m` default applies, data persists through save
5. `npm test` must be green before proceeding

### Incremental Delivery

1. Setup + Foundational → Types ready
2. US1 → Timing inputs functional → Test independently → Deploy/demo (MVP!)
3. US2 → Discard Changes button → Test independently → Deploy/demo
4. US3 → Page cleanup → Test independently → Deploy/demo
5. Polish → Full validation

### Parallel Strategy (single developer, sequential)

Recommended order for a single developer:

```
Phase 1 → Phase 2 → Phase 3 (US1) → Phase 4 (US2) → Phase 5 (US3) → Phase 6
```

US3 (deleting pages) is low-risk and can be interspersed between US1/US2 tasks if needed — it is entirely independent.

---

## Task Summary

| Phase | Tasks | Count |
|-------|-------|-------|
| Phase 1: Setup | T001 | 1 |
| Phase 2: Foundational | T002–T003 | 2 |
| Phase 3: US1 — Performer Run Times | T004–T013 | 10 |
| Phase 4: US2 — Discard Changes | T014–T017 | 4 |
| Phase 5: US3 — Page Cleanup | T018–T028 | 11 |
| Phase 6: Polish | T029–T033 | 5 |
| **Total** | | **33** |

### Parallel opportunities identified

- US1 test writing: T004 + T005 + T006 (3 files, all parallel)
- US3 deletions: T020–T028 (9 files, all parallel after T019)
- US2 tests: T014 + T015 (2 files, parallel)

### Independent test criteria per story

| Story | Independent Test |
|-------|-----------------|
| US1 | Three performers at `20m` each → total shows `1h`; empty card → total shows `0h` |
| US2 | Add performer → click Discard → performer gone, no page reload |
| US3 | Nav has no Schedule/Contacts/Performers links; routes return 404 |

### Suggested MVP scope

**US1 only** (Phase 1 + 2 + 3) — delivers the core scheduling value with zero regressions. US2 and US3 can be batched into a follow-up deploy.
