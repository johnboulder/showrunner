# Implementation Plan: Show Instance Management Completion

**Feature Branch**: `004-show-instance-management`  
**Created**: 2026-02-22  
**Status**: Draft  
**Input**: [specs/004-show-instance-management/spec.md](specs/004-show-instance-management/spec.md)

---

## Goals

- Complete in-place lineup editing on `/shows/{showId}/manage` for show instance cards.
- Persist lineup changes (add + reorder) and reload accurately.
- Enforce performer ownership isolation (per-user scope) while keeping data model future-friendly.
- Keep the show-instance card visuals and interaction style unchanged (no drawers/menus/modals).
- Add drag-and-drop with keyboard-accessible fallback.

## Non-Goals

- Performer profile claiming, global performer visibility, or cross-producer sharing.
- New management pages or secondary UI surfaces for editing.
- Real-time collaboration or presence.

---

## Current State Summary

- Show instance cards exist and display date/time/lineup.
- Adding performers is partially implemented but not fully persisted or reliable.
- No stable drag-and-drop persistence for lineup ordering.
- Backend lookup-and-create behavior for performers is incomplete or inconsistent.

---

## Architecture & Data Considerations

### Data Relationships (Expected)

- `performer_profiles` (or similar) scoped by `user_id`.
- `show_instances` (or similar) with a lineup relation.
- `show_instance_performers` (or similar junction) with `position` to preserve order.

### Ownership Isolation

- Performer lookup must include `user_id` (or equivalent ownership field).
- When creating a performer, set `user_id` to current auth user.
- RLS policies must enforce per-user visibility.

### Future-Friendly Model

- Avoid storing raw performer names on lineup entries.
- Use performer references (IDs) with a stable lookup that can later map to a global identity.

---

## Plan Overview

### Phase 1: Discovery and Data Path Validation (P1)

1. **Map current lineup persistence flow**
   - Identify current service calls and DB tables for show instance lineup
   - Confirm existing models for performers and lineup entries
   - Confirm ownership fields and RLS policies

2. **Confirm persistence shape**
   - Decide whether current storage uses `position` on a join table or array field
   - Align with existing data model to minimize migrations

**Deliverables**:
- Clear map of current DB tables and code paths
- Decision on lineup storage strategy (position column vs array)

---

### Phase 2: Backend Logic Completion (P1)

3. **Implement performer lookup and reuse**
   - Search for performer by normalized name + `user_id`
   - Reuse existing performer when present
   - Create performer when not found

4. **Persist lineup changes**
   - Update API/service to save lineup order using performer IDs
   - Ensure updates are atomic (transaction or ordered upsert)
   - Handle empty lineup (persist empty state)

5. **Data consistency and validation**
   - Validate performer name input (trim, non-empty)
   - Normalize comparisons (case-insensitive + trimmed)

**Deliverables**:
- Reliable save endpoint/service for lineup updates
- Reuse-or-create performer logic implemented
- Input validation enforced

---

### Phase 3: Frontend In-Place Editing (P1)

6. **Inline add performer flow**
   - Keep UI on card surface
   - Save action near lineup controls
   - Success and error feedback inline

7. **Drag-and-drop reorder**
   - Implement DnD with keyboard-accessible fallback
   - Prevent drag on single-item list
   - Keep design minimal (subtle drag handles)

8. **Optimistic updates + rollback on failure**
   - Update UI immediately on reorder/add
   - Revert on save error and show inline message

**Deliverables**:
- In-place add and save flow
- DnD reorder with fallback
- Inline feedback and error handling

---

### Phase 4: Testing and Hardening (P1/P2)

9. **Unit tests**
   - Performer lookup and create logic
   - Lineup persistence ordering logic

10. **Integration tests**
   - Add performer + save + reload
   - Reorder + save + reload
   - Ownership isolation (two users)

11. **E2E smoke**
   - Manage page in-place edit flow
   - DnD reorder in browser

**Deliverables**:
- Test coverage for core scenarios and edge cases
- Regressions prevented for lineup persistence

---

## Implementation Details

### Suggested Code Areas (to confirm in Phase 1)

- Frontend:
  - `app/routes/shows/manage/...` (manage route components)
  - `app/components/show-instance-card.tsx` (or equivalent)
  - `app/services/...` (lineup save and performer lookup)

- Backend (Supabase):
  - `performer_profiles` table (or equivalent)
  - `show_instance_performers` join table with `position`
  - RLS policies for `user_id` scope

### Drag-and-Drop Library

- Prefer a minimal, accessible library with keyboard support.
- If library is not feasible, provide a non-drag fallback (move up/down buttons).

---

## Risks & Mitigations

1. **RLS blocks server operations**
   - Mitigation: ensure client uses user session and policies allow self-owned writes.

2. **Duplicate performers due to case differences**
   - Mitigation: normalize names (trim + lowercase) for lookup.

3. **Order persistence drift**
   - Mitigation: persist explicit `position` with deterministic ordering.

4. **DnD accessibility gaps**
   - Mitigation: add keyboard fallback (move up/down) if library lacks support.

5. **Partial failures on save**
   - Mitigation: update in transaction or atomic upsert; rollback UI on error.

---

## Success Metrics

- Add performer + save persists across reload in 100% of manual tests.
- Reorder + save persists across reload in 100% of manual tests.
- Duplicate performer creation does not occur for same user and name.
- No other users can see or reuse a performer created by someone else.

---

## Open Questions (from spec)

1. Should lineup order use `position` column or ordered array?
2. Should performer lookup be exact or case-insensitive?
3. Do we need remove-performer in this iteration?
4. DnD library vs native HTML5 drag?

**Recommendation**:
- Use a `position` column on a join table if available.
- Case-insensitive + trimmed lookup.
- Allow removing performers if already supported in current UI, otherwise defer.
- Use a lightweight DnD library with keyboard fallback.

---

## Acceptance Criteria Traceability

- FR-001, FR-002, FR-003: Covered by Phase 3 tasks + persistence flow.
- FR-004, FR-005: Covered by DnD + ordered persistence.
- FR-006, FR-007: Covered by backend lookup/create logic.
- FR-008: Covered by RLS + `user_id` filters.
- FR-009: Covered by UI constraint (no new surfaces).
- FR-010: Covered by ID-based lineup references.

---

## Test Plan Summary

- **Unit**: performer lookup, normalization, lineup order persistence.
- **Integration**: add + save + reload, reorder + save + reload, ownership isolation.
- **E2E**: manage page in-place edit flow and DnD behavior.

---

## Definition of Done Alignment

- All acceptance scenarios pass with tests.
- UI stays in-place (no new modals or drawers).
- DnD reorder works with mouse and keyboard (or fallback).
- Data is scoped to current user and persists correctly.
- Lint and tests pass.
