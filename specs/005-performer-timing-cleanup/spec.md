# Feature Specification: Show Instance Performer Timing & Page Cleanup

**Feature Branch**: `005-performer-timing-cleanup`  
**Created**: 2026-03-18  
**Status**: Draft  
**Input**: User description: "Remove the schedule page, the contacts page, and the performers page and any code that becomes unused because of them. On the show instance management card, add a Discard Changes button alongside Save Changes. Add an input field for performer time (format: 8m, 45m, 1h). Total runtime at bottom defaults to 0h; new performers default to 8m."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Assign and Track Performer Run Times (Priority: P1)

A show producer is building the lineup for an upcoming show instance. After adding three performers to the card, they want to know the total show runtime before it runs too long. They set each performer's time individually (e.g., 8m, 20m, 1h), and the card immediately displays the updated total at the bottom of the lineup.

**Why this priority**: This is the core new capability — giving producers visibility into total runtime directly from the show instance card. All other stories in this feature depend on or complement it.

**Independent Test**: Can be fully tested by opening a show instance card, adding performers, editing their time values, and verifying the total updates correctly. Delivers standalone value as a scheduling aid.

**Acceptance Scenarios**:

1. **Given** a show instance card with no performers, **When** the card is viewed, **Then** the total runtime displays as `0h`.
2. **Given** a show instance card, **When** a new performer is added, **Then** that performer's time input is pre-filled with `8m`.
3. **Given** performers with time values of `20m`, `20m`, and `20m`, **When** the card is displayed, **Then** the total runtime reads `1h`.
4. **Given** a performer time input showing `8m`, **When** the user changes it to `45m`, **Then** the total runtime updates to reflect the new value.
5. **Given** performers with mixed units (e.g., `30m` and `1h`), **When** the card is viewed, **Then** the total runtime is calculated correctly.

---

### User Story 2 — Discard Unsaved Changes (Priority: P2)

A show producer has made several changes to a show instance card — reordered performers, adjusted times — but then decides the original lineup was better. Instead of refreshing the page, they click "Discard Changes" and the card reverts instantly to the last saved state.

**Why this priority**: Improves editing confidence without requiring a page reload. Valuable independently but secondary to the timing feature.

**Independent Test**: Can be tested by modifying a show instance card (adding a performer, changing a time), clicking "Discard Changes", and confirming the card returns to its prior saved state — all without a page reload.

**Acceptance Scenarios**:

1. **Given** a show instance card with saved data, **When** the user modifies any field, **Then** both "Save Changes" and "Discard Changes" buttons are visible.
2. **Given** a user who has added a new performer to a card, **When** they click "Discard Changes", **Then** the newly added performer is removed and the card shows the original saved state.
3. **Given** a user who has changed a performer's time, **When** they click "Discard Changes", **Then** the time reverts to the previously saved value.
4. **Given** a user on a show instance card with no unsaved changes, **Then** "Discard Changes" behavior is consistent with the application's standard edit-state logic.

---

### User Story 3 — Simplified Navigation (Priority: P3)

A user opens the application and navigates via the main menu. The schedule, contacts, and performers pages no longer appear in the navigation. The application feels focused on show management without orphaned links or broken routes.

**Why this priority**: Cleanup work that reduces confusion and dead code. Independently deployable — removing pages does not break any other functionality.

**Independent Test**: Can be tested by verifying that navigation contains no links to the removed pages, and that navigating to the old URLs results in a not-found or redirect response.

**Acceptance Scenarios**:

1. **Given** a user in the application, **When** they view the navigation, **Then** no links to "Schedule", "Contacts", or "Performers" pages appear.
2. **Given** a user who navigates directly to a removed page's URL, **Then** they receive an appropriate not-found or redirect response (no broken page).

---

### Edge Cases

- What happens when a user enters an invalid time format (e.g., `abc`, `5x`, empty string)? The input should reject or revert to the previous valid value; the total runtime should not break.
- What happens if a performer's time input is cleared entirely? The field should default back to `8m` or treat empty as `0m` for total calculation purposes.
- What happens when the total runtime exceeds common show lengths (e.g., 3h+)? The total should display correctly regardless of magnitude.
- What happens when a user discards changes that include a performer added for the first time? The performer should not remain in the list.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each performer slot on a show instance card MUST display an editable time input field.
- **FR-002**: Time values MUST follow the format `{positive integer}{unit}` where unit is `m` (minutes) or `h` (hours); examples: `8m`, `45m`, `1h`, `2h`.
- **FR-003**: When a new performer is added to a show instance, their time input MUST default to `8m`.
- **FR-004**: The show instance card MUST display a running total of all performer times at the bottom of the performer list.
- **FR-005**: When a show instance has no performers, the total runtime MUST display as `0h`.
- **FR-006**: The total runtime MUST be recalculated immediately whenever any individual performer time changes.
- **FR-007**: A "Discard Changes" button MUST appear on the show instance card whenever there are unsaved modifications.
- **FR-008**: The "Discard Changes" button MUST appear alongside the existing "Save Changes" button.
- **FR-009**: Clicking "Discard Changes" MUST restore the card to its last saved state without a page reload.
- **FR-010**: The Schedule page MUST be removed from the application, including its route, navigation link, and associated components.
- **FR-011**: The Contacts page MUST be removed from the application, including its route, navigation link, and associated components.
- **FR-012**: The Performers page MUST be removed from the application, including its route, navigation link, and associated components.
- **FR-013**: Any code (components, services, utilities) that becomes entirely unused after the page removals MUST also be removed.

### Key Entities

- **ShowInstancePerformer**: Represents a performer booked for a specific show instance. Gains a `performance_time` attribute (string in `{number}{unit}` format, e.g., `"8m"`).
- **ShowInstance**: Aggregates performer slots. Its card view derives a computed `total_runtime` from the sum of all `performance_time` values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The total runtime on a show instance card always equals the sum of all individual performer times; zero discrepancy on any valid set of inputs.
- **SC-002**: A show instance card with no performers displays `0h` as the total runtime, with no user action required.
- **SC-003**: Every newly added performer starts with exactly `8m` as their time value, with no manual input required.
- **SC-004**: A user can discard all unsaved changes to a show instance card in a single click, returning to the last saved state within the same page session.
- **SC-005**: After the cleanup, navigating to previously existing schedule, contacts, and performers URLs produces no broken pages or navigation links.
- **SC-006**: Total runtime calculation handles mixed units (minutes and hours within the same lineup) without error.

## Assumptions

- Time inputs accept positive whole numbers only (no fractional values like `1.5h`).
- The total runtime is displayed in a human-readable normalized form (e.g., `90m` displays as `1h 30m`; `60m` displays as `1h`; values under 60 minutes display as `{n}m`).
- The `performance_time` field is stored as a string (e.g., `"8m"`, `"1h"`) in the database, consistent with the display format.
- "Discard Changes" affects only the current show instance card being edited, not any other cards on the page.
- The Discard Changes button is always visible when the card is in an unsaved state, not only after a specific user interaction.
