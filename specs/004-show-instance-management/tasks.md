# Implementation Tasks: Show Instance Management Completion

**Feature Branch**: `004-show-instance-management`  
**Created**: 2026-02-22  
**Status**: Draft  
**Input**: [specs/004-show-instance-management/plan.md](specs/004-show-instance-management/plan.md)

---

## Overview

This task breakdown converts the plan into concrete, testable work items. Tasks are ordered to unblock dependent work and keep the UI in-place while finishing persistence and DnD behavior.

**Estimates**: 1-5 points (5 = highest complexity)

---

## Phase 1: Discovery and Data Path Validation (P1)

### TASK 1.1: Map current lineup persistence flow

**Goal**: Identify existing code paths, tables, and policies for show instance lineup persistence.

**Steps**:
- Locate manage route components for show instances
- Trace service methods called on save
- Identify tables used for lineup data and performer entities
- Confirm RLS policies and ownership constraints

**Acceptance Criteria**:
- Documented path for save and load flows
- Confirmed table names and columns used
- Confirmed ownership scope (`user_id` or equivalent)

**Dependencies**: None

**Complexity**: 2

**Tests**: None (discovery)

---

### TASK 1.2: Confirm lineup storage strategy

**Goal**: Decide whether ordering is stored via `position` column on a join table or array field on instance record.

**Steps**:
- Inspect current schema for lineup ordering fields
- Confirm if ordering is already enforced in queries
- Decide on approach that minimizes migration risk

**Acceptance Criteria**:
- Documented decision for ordering persistence
- Confirmed query ordering strategy

**Dependencies**: TASK 1.1

**Complexity**: 1

**Tests**: None (decision)

---

## Phase 2: Backend Logic Completion (P1)

### TASK 2.1: Implement performer lookup and reuse

**Goal**: Search existing performers by normalized name + current user and reuse if present.

**Steps**:
- Normalize input (trim + case-insensitive)
- Query performers scoped by user
- Reuse existing performer ID if matched
- Create new performer record if not found

**Acceptance Criteria**:
- No duplicate performers for same user/name
- New performer created when missing
- Lookup scoped to current user only

**Dependencies**: TASK 1.1

**Complexity**: 2

**Tests**:
- Unit: normalization and lookup logic
- Integration: reuse existing performer vs create new

---

### TASK 2.2: Persist lineup updates with order

**Goal**: Save lineup entries with performer IDs and ordering in a single operation.

**Steps**:
- Accept ordered performer list from UI
- Upsert join rows with `position`
- Remove deleted entries when lineup shrinks
- Ensure operation is atomic or deterministic

**Acceptance Criteria**:
- Lineup saves with correct order
- Empty lineup persists correctly
- No orphaned join rows

**Dependencies**: TASK 1.2, TASK 2.1

**Complexity**: 3

**Tests**:
- Unit: ordering logic
- Integration: save + reload order

---

### TASK 2.3: Validate performer input and normalize

**Goal**: Prevent empty or whitespace performers and ensure consistent matching.

**Steps**:
- Trim whitespace and validate non-empty
- Normalize case for lookup comparisons
- Return inline validation errors to UI

**Acceptance Criteria**:
- Empty names blocked with inline error
- Case-insensitive matches reuse existing performers

**Dependencies**: TASK 2.1

**Complexity**: 1

**Tests**:
- Unit: input validation and normalization

---

## Phase 3: Frontend In-Place Editing (P1)

### TASK 3.1: Inline add performer flow

**Goal**: Add performers directly within the card and save in-place.

**Steps**:
- Keep inputs and actions on the card surface
- Provide save control adjacent to lineup
- Display inline success/error feedback

**Acceptance Criteria**:
- No modals/drawers introduced
- Save feedback visible on card
- Added performer appears immediately after save

**Dependencies**: TASK 2.1, TASK 2.2

**Complexity**: 2

**Tests**:
- Integration: add + save + reload

---

### TASK 3.2: Drag-and-drop reorder with fallback

**Goal**: Reorder lineup via DnD with keyboard-accessible fallback.

**Steps**:
- Implement DnD reorder on lineup list
- Add fallback controls (move up/down) if needed
- Disable drag for single-item lineup

**Acceptance Criteria**:
- Drag reorder updates UI order
- Fallback available for keyboard
- Single-item lineup does not show drag affordances

**Dependencies**: TASK 2.2

**Complexity**: 3

**Tests**:
- Integration: reorder + save + reload
- E2E: DnD behavior

---

### TASK 3.3: Optimistic updates and rollback

**Goal**: Keep UI responsive and recover on save errors.

**Steps**:
- Optimistically update lineup on reorder/add
- If save fails, show inline error and restore last saved state

**Acceptance Criteria**:
- Errors do not leave UI in inconsistent state
- Saved state is restored on failure

**Dependencies**: TASK 3.1, TASK 3.2

**Complexity**: 2

**Tests**:
- Integration: simulate save error and rollback

---

## Phase 4: Testing and Hardening (P1/P2)

### TASK 4.1: Unit tests for performer lookup and lineup ordering

**Goal**: Verify lookup, creation, normalization, and ordering logic.

**Acceptance Criteria**:
- Tests cover normalize + reuse + create logic
- Tests cover ordering persistence rules

**Dependencies**: TASK 2.1, TASK 2.2, TASK 2.3

**Complexity**: 2

**Tests**:
- Unit test suite for service functions

---

### TASK 4.2: Integration tests for manage page

**Goal**: Validate add + save + reload, reorder + save + reload, and ownership isolation.

**Acceptance Criteria**:
- Add performer persists after reload
- Reorder persists after reload
- Two users cannot see each other’s performers

**Dependencies**: TASK 3.1, TASK 3.2

**Complexity**: 3

**Tests**:
- Integration tests for manage route services

---

### TASK 4.3: E2E smoke tests for in-place editing

**Goal**: Verify end-to-end workflow in browser.

**Acceptance Criteria**:
- Manage page supports inline add + save
- DnD reorder works in UI
- Lineup remains correct after reload

**Dependencies**: TASK 3.1, TASK 3.2

**Complexity**: 3

**Tests**:
- E2E test suite for `/shows/{showId}/manage`

---

## Dependency Map

```
TASK 1.1 → TASK 1.2 → TASK 2.2
TASK 1.1 → TASK 2.1 → TASK 2.3
TASK 2.1 + TASK 2.2 → TASK 3.1
TASK 2.2 → TASK 3.2 → TASK 3.3
TASK 2.1/2.2/2.3 → TASK 4.1
TASK 3.1/3.2 → TASK 4.2 → TASK 4.3
```

---

## Suggested Execution Order

1. TASK 1.1 (Flow discovery)
2. TASK 1.2 (Storage strategy)
3. TASK 2.1 (Lookup/reuse)
4. TASK 2.2 (Persist order)
5. TASK 2.3 (Validation)
6. TASK 3.1 (Inline add + save)
7. TASK 3.2 (DnD reorder)
8. TASK 3.3 (Optimistic + rollback)
9. TASK 4.1 (Unit tests)
10. TASK 4.2 (Integration tests)
11. TASK 4.3 (E2E tests)

---

## Definition of Done

- All acceptance scenarios in spec pass.
- Add and reorder persist across reload.
- Performers are scoped to the current user.
- UI remains in-place with no new surfaces.
- Tests pass (unit, integration, E2E).
