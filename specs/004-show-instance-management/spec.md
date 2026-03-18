# Feature Specification: Show Instance Management Completion

**Feature Branch**: `004-show-instance-management`  
**Created**: 2026-02-22  
**Status**: Draft  
**Input**: User description: "We currently have a partially implemented feature under the page `/shows/{show id}/manage` where a user can manage individual show instances. Currently, a show instance is represented on this page by a card that contains the date, time, and show's lineup. These instance cards need to remain simple, and all features related to editing information about anything, even shows, should be done in-place. In other words, we shouldn't be opening up a menu, or a drawer, or making anything else appear on the page to allow people to edit things. They should always be able to edit things in place, and commit those changes by clicking a save button or something even simpler. The visuals of the show-instance-card are currently good, and make sense. It's clear that you can add performers to a show, and you can change the lineup by adding more performers. What needs to happen on this page is we need to complete the implementation of this page so that everything works as expected. I need to be able to add a performer to a show, save the changes, and then see that change to the lineup on the card. Additionally, I should be able to rearrange performers in the lineup by dragging and dropping the performer name in the list. When adding a performer to a list, in the backend, let's search for whether a performer with that name already exists, and select that performer from our database. Otherwise, we should create a new performer. Performers created by one user should not be visible by other users. The way this is implemented should not close us off to the option in the future to allow performers to claim and update their profile, and allow other producers to see performers that have been added by other producers (this should not be a feature that is implemented as part of the feature being described now)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add a Performer In-Place (Priority: P1)

As a producer managing a show instance, I can add a performer directly on the instance card and save the lineup in-place so the new performer appears immediately on the card.

**Why this priority**: This is the core workflow for show instance management and must work reliably to complete the feature.

**Independent Test**: Create a show instance, add a performer in-place, save, reload the page, and confirm the lineup includes the new performer.

**Acceptance Scenarios**:

1. **Given** I am on `/shows/{showId}/manage`, **When** I add a performer name on a show instance card and click Save, **Then** the performer appears in the lineup immediately
2. **Given** I saved a lineup change, **When** I refresh the page, **Then** the performer remains in the lineup (data persisted)
3. **Given** I enter a performer name that already exists for me, **When** I save, **Then** the lineup uses the existing performer record instead of creating a duplicate
4. **Given** I enter a new performer name, **When** I save, **Then** a new performer record is created and linked to the instance lineup

---

### User Story 2 - Reorder Performers via Drag and Drop (Priority: P1)

As a producer, I can drag and drop performers within a lineup to rearrange their order, and the new order is saved in-place.

**Why this priority**: Lineup order is part of the show instance details and must be easy to adjust.

**Independent Test**: Drag two performers to swap order, save, refresh the page, and confirm the order persists.

**Acceptance Scenarios**:

1. **Given** a lineup with multiple performers, **When** I drag a performer to a new position, **Then** the list updates visually to the new order
2. **Given** I reorder performers, **When** I click Save, **Then** the new order is persisted
3. **Given** I refresh after saving, **When** the page reloads, **Then** the lineup order matches the saved order
4. **Given** I drag a performer but do not save, **When** I navigate away or refresh, **Then** the order reverts to the last saved state

---

### User Story 3 - Keep Editing In-Place (Priority: P1)

As a producer, I can edit show instance details directly on the card without opening any drawers, menus, or secondary surfaces.

**Why this priority**: The UI requirement explicitly forbids drawers or menus and keeps editing in-place.

**Independent Test**: Verify that all editing (add, reorder, save) is available directly in the card with no modal or menu interactions.

**Acceptance Scenarios**:

1. **Given** a show instance card, **When** I edit the lineup, **Then** all controls remain in the card surface with no new panels
2. **Given** I add or reorder performers, **When** I want to commit changes, **Then** a simple Save action is available in the card
3. **Given** I need to cancel changes, **When** I leave the card without saving, **Then** the card returns to its prior saved state on reload

---

### User Story 4 - Performer Visibility Scoped to Owner (Priority: P2)

As a producer, I should only see and use performers that I created, so performers from other users are not visible in my lists or searches.

**Why this priority**: Data isolation is required for privacy and correctness.

**Independent Test**: Two users create performers with the same name; each user should only see their own performers.

**Acceptance Scenarios**:

1. **Given** a performer created by another user, **When** I search or add by name, **Then** that performer is not returned for me
2. **Given** I create a performer, **When** another user searches by that name, **Then** they do not see my performer
3. **Given** I add a performer by name, **When** a performer with that name exists for me, **Then** my performer is reused

---

### User Story 5 - Future-Friendly Performer Ownership (Priority: P3)

As a product owner, I want the performer creation and linkage to allow future changes where performers can claim profiles and be visible across producers, without requiring a rewrite of lineup management.

**Why this priority**: Prevents design choices that block future cross-producer visibility.

**Independent Test**: Data model allows separation between a performer identity and a per-producer visibility scope.

**Acceptance Scenarios**:

1. **Given** a performer record is created, **When** we later add claiming and sharing, **Then** the model can associate a global performer identity with per-producer visibility
2. **Given** lineup entries, **When** future sharing is implemented, **Then** no data migration is required to preserve lineup order or references

---

### Edge Cases

- What happens if a performer name is empty or whitespace?
  - Validate and block save with inline feedback

- What happens if two performers have the same name for the same user?
  - Prevent duplicates by reusing existing performer records during save

- What happens if drag and drop is attempted with only one performer?
  - No reorder handles should appear or drag should be disabled

- What happens if the save request fails?
  - Show inline error and keep unsaved state available for retry

- What happens if the lineup is changed by another session?
  - Use optimistic updates but refresh the lineup on save failure to avoid inconsistencies

- What happens if the user removes all performers?
  - Allow empty lineup and persist it

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The show instance card must allow adding a performer inline without opening menus, drawers, or modals
- **FR-002**: The show instance card must allow saving lineup changes with a simple in-place action (Save or equivalent)
- **FR-003**: The lineup must persist to the database and render consistently after reload
- **FR-004**: Performers must be reorderable via drag and drop in the lineup list
- **FR-005**: Reordered lineups must persist to the database and load in the saved order
- **FR-006**: When saving a performer name, the backend must search for an existing performer for the current user and reuse it if found
- **FR-007**: If no matching performer exists for the current user, the backend must create a new performer record
- **FR-008**: Performers are scoped to the creating user and must not be visible to other users
- **FR-009**: The implementation must preserve the current show-instance-card visual layout
- **FR-010**: The implementation must remain compatible with a future model where performers can claim profiles and be visible across producers

### Non-Functional Requirements

- **NFR-001**: All UI changes must be in-place with no new panels or popovers
- **NFR-002**: Drag and drop must be keyboard accessible or have a non-drag fallback for reordering
- **NFR-003**: Save operations must provide immediate feedback (success or error) within the card
- **NFR-004**: The solution must maintain data integrity under concurrent edits
- **NFR-005**: All new components and files must follow kebab-case naming

## UI/UX Requirements

- The show instance card layout remains unchanged
- Add-performer controls remain visible inline within the card
- Save action is directly adjacent to the lineup edit controls
- Drag handles (if present) are subtle and do not clutter the card
- Errors are displayed inline within the card, not in a modal

## Data Model Considerations

- Performer lookup must be scoped by `user_id` or equivalent ownership field
- Lineup ordering must be persisted (ordered list or junction table with position column)
- Lineup entries reference performer records, not raw strings
- The data model should allow later addition of a global performer identity without breaking existing references

## Out of Scope

- Performer profile claiming and public visibility across producers
- New management pages or drawers for editing show instances
- Global performer search across all users
- Real-time collaborative editing

## Open Questions

1. ~~Should lineup order be stored as a numeric `position` column or as an ordered array on the instance record?~~  
   **Resolved**: `position INTEGER` column on the `show_instance_performers` join table. Migration `20260222000000_add_performer_position.sql` implements this.

2. ~~Should a performer lookup be exact match only, or case-insensitive and trimmed?~~  
   **Resolved**: Case-insensitive (`.ilike()`) with trimming via `normalizePerformerName()` in `performer-service.ts`.

3. ~~Do we need to support removing performers from the lineup in this iteration?~~  
   **Resolved**: Yes. Users can delete performers from the list inline. The save operation removes any performers no longer in the list from the `show_instance_performers` table.

4. ~~Should drag and drop be implemented with an existing library or native HTML5 drag events?~~  
   **Resolved**: Native HTML5 drag events in `editable-list.tsx`. No additional DnD library dependency added. Keyboard-accessible Up/Down button fallback also implemented.

---

## Definition of Done

- [x] All acceptance scenarios pass
- [x] Unit tests cover performer lookup, creation, and lineup persistence
- [x] Integration tests cover add, save, reorder, and reload flows
- [x] UI remains in-place with no new panels or modals
- [x] Drag and drop works with mouse and keyboard (or provides fallback)
- [x] Data is scoped to the current user
- [x] All lint and test suites pass
