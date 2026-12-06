# Booking & Show Settings Enhancements, Cross-Show Drag-and-Drop, and "To Book" Drawer — Design Specification

**Date:** 2026-12-06  
**Status:** Draft (Automated Feature Factory)

---

## 1. Intent and the Why

Producers using Showrunner's spreadsheet planner (`/shows/:showId/manage`) currently face friction in three areas of their day-to-day booking workflow:

1. **Outreach & Show Metadata:**
   - The booking message copy button lives on every individual performer cell (`LineupSlotCell`), even though initial booking outreach is typically sent per show date with a standard invitation (`"Hey! Are you interested in doing [Show] on [Date] at [Time]?"`).
   - Group chat reminders lack venue address (`[Address]`) and calculated call time (`[CallTime]`), forcing producers to manually type venue details and subtract call-time offsets for every date.
   - `[Date]` currently formats both date and time together, making templates like `[Date] at [Time]` or `When: [Date], [Time]` awkward because `[Time]` was previously overloaded to mean performer set duration (`10m`).
2. **Moving Performers Across Dates:**
   - `ScheduleSheet` currently supports drag-and-drop reordering only *within* a single show date column. Moving a performer from one date to another requires removing them from the first column and re-typing/re-selecting them in the second.
3. **Tracking "To Book" Candidates:**
   - Producers keep a mental or external scratchpad of performers they want to book soon. Without an in-app "To book" list alongside the spreadsheet, they have to remember names or hunt through the full roster modal.

This specification unifies all seven requested enhancements into a cohesive update across `shows`, `show_to_book_performers`, `message-template.ts`, `ShowSettingsModal`, `ScheduleSheet`, `LineupSlotCell`, and `manage-shows.tsx`.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Per-date booking message copy:** Remove the per-performer booking message copy button from `LineupSlotCell` and place a booking message copy button in each show date column header in `ScheduleSheet`.
- **Updated default templates & variables:**
  - Default booking message template: `"Hey! Are you interested in doing [Show] on [Date] at [Time]?"`
  - Default group chat message template:
    ```
    Thanks for agreeing to do [Show]!

    When: [Date], [Time]
    Where: [Address]

    Call time is [CallTime]!
    ```
  - `[Date]` formats the show date (e.g., `Sunday, Dec 20, 2026`), `[Time]` formats the show start time (e.g., `8:00 PM`), `[Address]` interpolates `shows.address`, and `[CallTime]` interpolates `show_date - call_time_offset_minutes`.
- **Show call time & address settings:** Persist `call_time_offset_minutes` (default `15`) and `address` (nullable `TEXT`) on `public.shows`, editable in `ShowSettingsModal`.
- **Cross-column drag-and-drop:** Allow dragging a performer slot from any show date column to any other show date column (both onto occupied slots for positioned insertion and onto empty slots/columns for appending), with optimistic UI updates and duplicate-performer protection.
- **"To Book" collapsible left drawer:** Provide a floating/docked collapsible left drawer in `ScheduleSheet` backed by a persisted `show_to_book_performers` table, where producers can add/remove performers and drag them directly onto any show date column.
- **Test coverage:** Update and add Jest unit/component tests and Playwright E2E tests in `e2e/` covering all new behaviors.

### Non-Goals
- Automated SMS/email delivery of booking or group messages (messages are copied to clipboard).
- Per-show-date overrides for `address` or `call_time_offset_minutes` (these are show-level settings on `public.shows`, matching `message_template` and `default_performer_time`).
- Dragging backup rows across columns or dragging performers from a show column *back* into the "To book" drawer.
- Multi-select bulk drag-and-drop of multiple performers at once.

### Anti-Goals
- **Modal-blocking drawer for "To Book":** Using a Bootstrap `Offcanvas` with a backdrop (like `PerformerStatsDrawer`) would block pointer/drag-and-drop interaction with the `ScheduleSheet` columns. The "To book" drawer must remain non-blocking so users can drag directly onto date columns.
- **Client-only `localStorage` persistence for "To Book":** Storing the "To book" list only in `localStorage` would lose state across devices and hide it from show collaborators. It must be persisted in Supabase with per-show RLS.
- **Silent duplicate booking on drop:** Dropping a performer onto a date where they are already actively booked must not create a duplicate row or silently delete the source slot.

---

## 3. Constraints

1. **Stack:** React Router 7, React 19, TypeScript, Bootstrap 5 + React Bootstrap, custom CSS in `app/app.css`, Supabase (Postgres + RLS).
2. **Database & RLS (`CLAUDE.md`):**
   - Use PostgreSQL `TEXT` instead of `VARCHAR`.
   - Sequential migration in `supabase/migrations/` following `20261206000000_show_sharing_and_booking_template.sql`.
   - Reuse `public.get_user_show_role(auth.uid(), show_id)` for per-show RLS on any new table (`show_to_book_performers`), matching the `show_instances` pattern (`owner`, `admin`, `editor` can write; any collaborator can read).
3. **Code Conventions (`CLAUDE.md`):**
   - Kebab-case file names, PascalCase component names, no barrel `index.ts` files.
   - `react-icons` only (no raw emoji characters).
   - Co-located Jest tests in `__tests__/` directories; Playwright E2E tests in `e2e/`.
4. **Permissions:**
   - `viewer` role (`!permissions.canManageLineup`) must NOT be able to drag-and-drop performers, add/remove "To book" items, or edit show settings (`!permissions.canEditSettings`), but CAN copy booking and group chat messages from column headers.

---

## 4. Approaches

### 4.1 "To Book" Drawer Layout & Interaction
- **Option A — Non-blocking collapsible left sidebar/drawer inside `ScheduleSheet` (Chosen):**
  - Wrap the spreadsheet scroll container in a flex row (`schedule-sheet-body`). When open, a `250px` sticky/floating left drawer (`ToBookDrawer`) sits beside `.schedule-sheet-scroll`, with a toggle button (`To Book (N)`) in the `ScheduleSheet` toolbar.
  - *Pros:* Users can see all show date columns and drag performers directly from the "To book" list onto any date cell without closing a modal or losing scroll context. Collapses cleanly on narrow viewports or when not needed.
  - *Cons:* Takes `250px` of horizontal space when expanded (mitigated by making it collapsible and defaulting to collapsed on viewports `< 768px` or toggleable anytime).
- **Option B — React Bootstrap `Offcanvas` (like `PerformerStatsDrawer`):**
  - *Cons:* Renders a backdrop and portal that prevents HTML5 drag-and-drop onto the underlying table.
- **Option C — A fixed first column inside `<table>`:**
  - *Cons:* Couples "To book" row heights to lineup slot row indices (`rowIndex`), causing awkward empty cells and breaking `totalSlotRows` / summary / backups row alignment.

### 4.2 "To Book" Persistence
- **Option A — New `public.show_to_book_performers` table with per-show RLS (Chosen):**
  - Stores `(id, show_id, performer_id, position, created_by, created_at)` with `UNIQUE (show_id, performer_id)` and `ON DELETE CASCADE` on both `show_id` and `performer_id`.
  - *Pros:* Shared across all collaborators on the show, survives page reloads/devices, automatically cleans up when a show or performer is deleted.
  - *Cons:* Requires a new migration and service methods in `shows-service.ts`.
- **Option B — `localStorage` keyed by `showId`:**
  - *Cons:* Not shared with co-producers/editors and lost across browsers.

### 4.3 Cross-Column Drag-and-Drop Persistence
- **Option A — Optimistic move in `manage-shows.tsx` using existing `showsService` CRUD (`addPerformerToShowInstance`, `removePerformerFromShowInstance`, `reorderShowInstancePerformers`) (Chosen):**
  - *Pros:* Reuses existing RLS-protected endpoints and `applyOptimisticMutation` rollback pattern without needing a custom Postgres RPC.
  - *Cons:* Two sequential/parallel Supabase calls (insert target, delete source); if delete fails after insert succeeds, rollback reloads or compensates. Ordering insert-before-delete (or handling rollback via `loadAllData()`) ensures no data loss.
- **Option B — New Postgres RPC `move_show_instance_performer`:**
  - *Cons:* Duplicates validation and position-shifting logic in SQL for marginal gain at typical lineup sizes (5–20 performers per date).

---

## 5. Design

### 5.1 Database Migration (`supabase/migrations/20261206010000_show_call_time_address_and_to_book.sql`)

1. **Add `call_time_offset_minutes` and `address` to `public.shows`:**
   ```sql
   ALTER TABLE public.shows
     ADD COLUMN IF NOT EXISTS call_time_offset_minutes INTEGER NOT NULL DEFAULT 15
       CHECK (call_time_offset_minutes >= 0),
     ADD COLUMN IF NOT EXISTS address TEXT;
   ```
2. **Create `public.show_to_book_performers` table:**
   ```sql
   CREATE TABLE IF NOT EXISTS public.show_to_book_performers (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     show_id UUID NOT NULL REFERENCES public.shows(id) ON DELETE CASCADE,
     performer_id UUID NOT NULL REFERENCES public.performer_profiles(id) ON DELETE CASCADE,
     position INTEGER NOT NULL DEFAULT 0,
     created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     UNIQUE (show_id, performer_id)
   );

   CREATE INDEX IF NOT EXISTS idx_show_to_book_show_id
     ON public.show_to_book_performers(show_id, position);

   ALTER TABLE public.show_to_book_performers ENABLE ROW LEVEL SECURITY;
   GRANT ALL ON public.show_to_book_performers TO authenticated;
   ```
3. **RLS policies on `public.show_to_book_performers`:**
   - `SELECT`: `public.get_user_show_role(auth.uid(), show_id) IS NOT NULL`
   - `INSERT`, `UPDATE`, `DELETE`: `public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')`

### 5.2 Service & Type Changes (`app/services/shows-service.ts`)

1. **Extend `Show`, `CreateShowData`, `UpdateShowData`:**
   - `address?: string | null;`
   - `call_time_offset_minutes?: number | null;`
2. **Add `ShowToBookPerformer` interface:**
   ```ts
   export interface ShowToBookPerformer {
     id: string;
     show_id: string;
     performer_id: string;
     position: number;
     created_by?: string | null;
     created_at: string;
     performer_profile?: {
       id: string;
       user_id?: string | null;
       stage_name?: string;
       bio?: string;
       specialties: string[];
       profile_image_url?: string;
     };
   }
   ```
3. **Add `showsService` methods:**
   - `getToBookPerformers(showId: string)` — queries `show_to_book_performers` joined with `performer_profiles`, ordered by `position ASC, created_at ASC`.
   - `addToBookPerformer(showId: string, performerId: string, position: number)` — inserts and returns the joined row.
   - `removeToBookPerformer(id: string)` — deletes by row `id`.

### 5.3 Message Templates (`app/routes/shows/manage/utils/message-template.ts`)

1. **Updated default constants:**
   ```ts
   export const DEFAULT_MESSAGE_TEMPLATE =
     'Thanks for agreeing to do [Show]!\n\nWhen: [Date], [Time]\nWhere: [Address]\n\nCall time is [CallTime]!';

   export const DEFAULT_BOOKING_MESSAGE_TEMPLATE =
     'Hey! Are you interested in doing [Show] on [Date] at [Time]?';
   ```
2. **Formatting helpers:**
   - `formatShowDateOnly(showDateIso: string): string` — formats date only (`weekday: 'long', month: 'short', day: 'numeric', year: 'numeric'`); returns raw string if invalid.
   - `formatShowTimeOnly(showDateIso: string): string` — formats time only (`hour: 'numeric', minute: '2-digit'`); returns `''` if invalid.
   - `formatCallTime(showDateIso: string, offsetMinutes = 15): string` — subtracts `(offsetMinutes ?? 15) * 60_000` ms from `new Date(showDateIso).getTime()` and formats time only (`hour: 'numeric', minute: '2-digit'`); returns `''` if invalid.
   - Retain `formatShowDateForMessage(showDateIso)` if needed for backward compatibility in any existing callers.
3. **Unified template variables in `renderGroupChatMessage` and `renderBookingMessage`:**
   - Both functions accept `{ showTitle, showDateIso, address?, callTimeOffsetMinutes?, ticketUrl? }` (with `BookingMessageVars` keeping optional `performerName` / `performanceTime` only if a legacy custom template still contains `[Performer]`).
   - Replace:
     - `[Show]` → `vars.showTitle`
     - `[Date]` → `formatShowDateOnly(vars.showDateIso)`
     - `[Time]` → `formatShowTimeOnly(vars.showDateIso)`
     - `[Address]` → `vars.address?.trim() ?? ''`
     - `[CallTime]` → `formatCallTime(vars.showDateIso, vars.callTimeOffsetMinutes ?? 15)`
     - `[TicketLink]` → `vars.ticketUrl?.trim() ?? ''`

### 5.4 Show Settings Modal (`app/routes/shows/manage/components/show-settings-modal.tsx`)

1. **New form fields:**
   - **Venue / Address** (`controlId="show-settings-address"`): text input, placeholder `"e.g. 123 Main St, Comedy Club"`, optional.
   - **Call Time (minutes before show)** (`controlId="show-settings-call-time"`): number input (`min={0}`, `step={5}`), default `15`. Validated as a finite non-negative integer (`>= 0`); invalid values show an inline `Alert` validation error.
2. **Updated `onSave` payload:**
   ```ts
   onSave: (updates: {
     default_performer_time: string;
     address: string | null;
     call_time_offset_minutes: number;
     message_template: string | null;
     booking_message_template: string | null;
   }) => Promise<void> | void;
   ```
3. **Updated Available Variables legend:**
   - Lists `[Show]`, `[Date]`, `[Time]`, `[Address]`, `[CallTime]`, and `[TicketLink]` (removing `[Performer]` since booking messages are now copied per show date).

### 5.5 Per-Date Booking Copy & Removal of Per-Cell Copy

1. **`LineupSlotCell` (`app/routes/shows/manage/components/lineup-slot-cell.tsx`):**
   - Remove the `onCopyBookingMessage` prop, `copiedBooking` state, and the `<FaCopy />` booking message button from `.slot-meta-group`.
   - Keep drop warning badge, stage time pill, confirmation contact button (`<FaEnvelope />`), and remove button (`<FaTimes />`).
2. **`ScheduleSheet` column header (`app/routes/shows/manage/components/schedule-sheet.tsx`):**
   - Add a `"Copy booking message"` button (`aria-label="Copy booking message for <dateText>"`, `title="Copy booking message"`) next to the `"Copy group chat message"` button in each date column header, using `<FaPaperPlane />` or `<FaEnvelopeOpenText />` (distinct from `<FaCommentDots />` group chat and `<FaCopy />` duplicate date) with `<FaCheck className="text-success" />` 2-second feedback state (`copiedBookingFor`).
   - Renders `renderBookingMessage(currentShow.booking_message_template, { showTitle, showDateIso, address: currentShow.address, callTimeOffsetMinutes: currentShow.call_time_offset_minutes, ticketUrl: instance.ticket_url })`.
   - Update the group chat message button in the same header to also pass `address: currentShow.address` and `callTimeOffsetMinutes: currentShow.call_time_offset_minutes`.

### 5.6 Cross-Show Drag-and-Drop

1. **Unified `DragPayload` in `ScheduleSheet`:**
   ```ts
   type DragPayload =
     | { kind: 'slot'; instanceId: string; slotId: string; visibleIndex: number; performerId: string; stageName: string }
     | { kind: 'to-book'; toBookId: string; performerId: string; stageName: string };
   ```
2. **Same-column drop (`dragState.kind === 'slot'` and `dragState.instanceId === targetInstanceId`):**
   - Reorders within the column via `reorderWithinColumn` (existing behavior).
   - If dropped on an empty slot below the last performer in the same column, moves the performer to the end of that column's active lineup.
3. **Cross-column drop (`dragState.kind === 'slot'` and `dragState.instanceId !== targetInstanceId`):**
   - Any `LineupSlotCell` (occupied or empty) in `targetInstanceId` accepts `onDragOver` and `onDrop` when `permissions.canManageLineup` is true.
   - Calls `onMoveSlotBetweenInstances(sourceInstanceId, sourceSlotId, targetInstanceId, targetPosition)`.
   - **Duplicate check in `manage-shows.tsx`:** If `performer_id` is already an active (non-dropped, non-backup) slot on `targetInstanceId`, display an error (`"${stageName} is already on this date's lineup."`) and abort without removing from `sourceInstanceId`.
   - **Persistence:** Inserts into `targetInstanceId` (preserving `performance_time`, setting `booking_status: 'pending'` for the new date, at `targetPosition`), shifts/reorders target positions if inserted mid-list, and removes `sourceSlotId` from `sourceInstanceId`. Updates `instancePerformers` and `bookingHistory` optimistically with rollback on error.
4. **Empty `LineupSlotCell` drag support:**
   - Extend `LineupSlotCell` so empty cells also accept `draggableProps` (`onDragOver`, `onDragLeave`, `onDrop`, `isDragOver`) when `draggableProps` is passed, highlighting `.lineup-slot-cell.is-drag-over` on hover during a drag.

### 5.7 "To Book" Left Drawer (`ToBookDrawer`)

1. **New component:** `app/routes/shows/manage/components/to-book-drawer.tsx`
   - Props: `open`, `onToggle`, `items: ShowToBookPerformer[]`, `performersCatalog: PerformerProfile[]`, `statsMap: Map<string, PerformerStats>`, `readOnly?: boolean`, `onAddPerformer: (selection: PerformerTypeaheadSelection) => void`, `onRemoveItem: (id: string) => void`, `onDragStartItem: (item: ShowToBookPerformer, e: React.DragEvent) => void`, `onDragEndItem: () => void`.
   - UI structure:
     - Docked/floating left panel (`.to-book-drawer` in `app/app.css`, `width: 250px`, collapsible).
     - Header with `"To Book"` title, count badge, and collapse button.
     - `PerformerTypeahead` input (when `!readOnly`) to add performers (with fuzzy match support via `resolvePerformerFromSelection`, excluding `performer_id`s already in `items`).
     - Scrollable list of candidate cards; each shows `<FaGripVertical />`, `stageName`, and `<FaTimes />` remove button. Each card is `draggable={!readOnly}`.
2. **Toolbar toggle in `ScheduleSheet`:**
   - Add a `"To Book (N)"` button in `.schedule-sheet-toolbar` (e.g., next to `Roster & Stats`) to open/close the drawer.
3. **Drop from "To Book" onto a show date column:**
   - Dropping a `kind: 'to-book'` item onto any `LineupSlotCell` (occupied or empty) in `targetInstanceId` calls `onDropToBookPerformer(toBookItem, targetInstanceId, targetPosition)`.
   - In `manage-shows.tsx`:
     - Checks if `performer_id` is already active on `targetInstanceId`; if so, shows an error and leaves the item in "To Book".
     - Otherwise, adds the performer to `targetInstanceId` (using `currentShow.default_performer_time` and `booking_status: 'pending'`) and removes `toBookItem.id` from `show_to_book_performers` optimistically (rolling back if the add fails).

---

## 6. Testing Strategy

### Unit & Component Tests (Jest)
- `app/routes/shows/manage/utils/__tests__/message-template.test.ts`:
  - Verify updated `DEFAULT_MESSAGE_TEMPLATE` and `DEFAULT_BOOKING_MESSAGE_TEMPLATE`.
  - Test `formatShowDateOnly`, `formatShowTimeOnly`, and `formatCallTime` (including midnight wrap-around, `0` offset, custom offset, invalid date).
  - Test `[Date]`, `[Time]`, `[Address]`, `[CallTime]`, `[Show]`, `[TicketLink]` interpolation in both `renderGroupChatMessage` and `renderBookingMessage`.
- `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`:
  - Test rendering and saving `address` and `call_time_offset_minutes`, validation of negative/non-integer call time, and updated variable legend.
- `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`:
  - Verify per-performer booking copy button is removed.
  - Verify empty slot cell accepts `onDragOver` / `onDrop` and applies `is-drag-over` class.
- `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`:
  - Test adding via typeahead, removing items, read-only hiding of controls, and `dragStart` payload.
- `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`:
  - Test per-date header booking message copy button and updated group chat message rendering.
  - Test cross-column drag-and-drop callback invocation and "To Book" drop callback invocation.
- `app/services/__tests__/shows-service.test.ts`:
  - Test `getToBookPerformers`, `addToBookPerformer`, `removeToBookPerformer`, and `address` / `call_time_offset_minutes` in `updateShow`.
- `app/routes/shows/manage/__tests__/manage-shows.test.tsx`:
  - Test `handleMoveSlotBetweenInstances` (success, duplicate guard, error rollback) and `handleDropToBookPerformer`.

### End-to-End Tests (Playwright in `e2e/`)
- Update/add E2E coverage in `e2e/show-ux-improvements.spec.ts` or a new `e2e/booking-to-book-dnd.spec.ts`:
  - Configure `address` and `call_time_offset_minutes` in Show Settings, copy booking message and group chat message from a show date header, and verify clipboard contents.
  - Open the "To Book" left drawer, add a performer, drag/drop them onto a show date column, verify they appear in the lineup and are removed from "To Book".
  - Drag a performer from one show date column to another show date column and verify persistence across reload.

---

## 7. Calls Made

- **Call: Split `[Date]` (date-only) and `[Time]` (show start time) in message templates — why:** Both the new default booking message (`"...on [Date] at [Time]?"`) and group message (`"When: [Date], [Time]"`) require `[Date]` and `[Time]` to represent the show's date and start time separately, rather than `[Date]` containing both and `[Time]` meaning performer set duration.
- **Call: Remove per-performer booking copy button from `LineupSlotCell` and place it in each show date header — why:** Matches Requirement 1 directly and keeps the booking message consistent per show date.
- **Call: Use a non-blocking docked/floating left panel for `ToBookDrawer` instead of `Offcanvas` — why:** Bootstrap `Offcanvas` renders a modal backdrop that blocks HTML5 drag-and-drop onto `ScheduleSheet` columns.
- **Call: Persist "To Book" performers per-show in `public.show_to_book_performers` — why:** Survives reloads, enforces per-show collaborator RLS via `get_user_show_role`, and shares the list among producers on the same show.
- **Call: Reset `booking_status` to `'pending'` (while preserving `performance_time`) when moving a performer between show dates — why:** A performer's confirmation on one date does not imply confirmation on a different date.
- **Call: Remove a performer from "To Book" upon successful drop onto a show date — why:** Treats "To Book" as an actionable queue of performers waiting to be booked; if the target date already has that performer, the drop is rejected and the performer remains in "To Book".
