# Booking & Show Settings Enhancements, Cross-Show Drag-and-Drop, and "To Book" Drawer Implementation Plan

> **For agentic workers:** Use TDD (write failing test first, run to verify failure, implement, run to verify pass, commit). Follow repo conventions: kebab-case filenames, PascalCase components, no barrel `index.ts` files, `react-icons` only (no raw emojis), PostgreSQL `TEXT` (not `VARCHAR`), and per-show RLS via `public.get_user_show_role(auth.uid(), show_id)`.

**Goal:** Deliver per-date booking message copy in column headers, updated message templates with `[Date]`, `[Time]`, `[Address]`, and `[CallTime]`, persisted `address` and `call_time_offset_minutes` show settings, cross-column performer drag-and-drop, and a non-blocking collapsible `"To Book"` left drawer backed by `public.show_to_book_performers`.

**Architecture:** Database schema and `showsService` CRUD form the persistence layer; pure template utilities and leaf components (`ShowSettingsModal`, `LineupSlotCell`, `ToBookDrawer`) are updated/built independently; `ScheduleSheet` unifies drag-and-drop and header copy actions; `ManageShow` (`manage-shows.tsx`) wires optimistic mutations, duplicate guards, and rollbacks.

**Tech Stack:** React Router 7, React 19, TypeScript, React Bootstrap + Bootstrap 5, `react-icons`, Supabase (Postgres + RLS), Jest + React Testing Library, Playwright.

**Spec:** [2026-12-06-booking-settings-dnd-to-book-design.md](../../specs/2026-12-06-booking-settings-dnd-to-book-design.md)

---

## File Map

| Action | Path | Responsibility |
| :--- | :--- | :--- |
| Create | `supabase/migrations/20261206010000_show_call_time_address_and_to_book.sql` | Add `shows.call_time_offset_minutes`, `shows.address`, and `public.show_to_book_performers` with RLS |
| Modify | `app/services/shows-service.ts` | Extend `Show` / `CreateShowData` / `UpdateShowData`; add `ShowToBookPerformer` and `showsService` to-book CRUD |
| Modify | `app/services/__tests__/shows-service.test.ts` | Unit tests for `getToBookPerformers`, `addToBookPerformer`, `removeToBookPerformer`, and `updateShow` fields |
| Modify | `app/routes/shows/manage/utils/message-template.ts` | New default templates, `formatShowDateOnly`, `formatShowTimeOnly`, `formatCallTime`, updated renderers |
| Modify | `app/routes/shows/manage/utils/__tests__/message-template.test.ts` | Unit tests for date/time/call-time formatters and template interpolation |
| Modify | `app/routes/shows/manage/components/show-settings-modal.tsx` | Add Venue/Address and Call Time offset inputs, validation, and updated variable legend |
| Modify | `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx` | Tests for address/call-time rendering, validation, and save payload |
| Modify | `app/routes/shows/manage/components/lineup-slot-cell.tsx` | Remove per-cell booking copy button; allow empty slot cells to accept `draggableProps` drop events |
| Modify | `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx` | Verify booking copy button removal and empty-slot drop target behavior |
| Modify | `app/app.css` | Styles for `.schedule-sheet-body`, `.to-book-drawer`, `.to-book-card` |
| Create | `app/routes/shows/manage/components/to-book-drawer.tsx` | Non-blocking collapsible left drawer for "To Book" performers |
| Create | `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx` | Component tests for `ToBookDrawer` |
| Modify | `app/routes/shows/manage/components/schedule-sheet.tsx` | Header booking copy button, "To Book" drawer toggle/layout, unified cross-column & to-book DnD |
| Modify | `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` | Tests for header booking copy, updated group chat vars, cross-column DnD, and to-book drop |
| Modify | `app/routes/shows/manage/manage-shows.tsx` | Load to-book performers; optimistic `handleMoveSlotBetweenInstances`, `handleDropToBookPerformer`, and to-book CRUD |
| Modify | `app/routes/shows/manage/__tests__/manage-shows.test.tsx` | Unit/integration tests for cross-column move, duplicate guard, rollback, and to-book drop |
| Modify | `e2e/show-collaboration-ux.spec.ts` | Update booking copy assertion from per-cell to column header |
| Create | `e2e/booking-to-book-dnd.spec.ts` | E2E tests for address/call-time settings, header copy, To Book drawer DnD, and cross-column DnD |

---

### Task 1: Database Migration & `showsService` Extensions

**Complexity:** `routine`
**Consumes:** Existing `supabase/migrations/20261206000000_show_sharing_and_booking_template.sql` (`public.get_user_show_role`), `app/services/shows-service.ts`, `app/services/__tests__/shows-service.test.ts`
**Produces:** `supabase/migrations/20261206010000_show_call_time_address_and_to_book.sql`, updated `Show`/`CreateShowData`/`UpdateShowData`, `ShowToBookPerformer`, and `showsService.{getToBookPerformers, addToBookPerformer, removeToBookPerformer}`

**Files:**
- Create: `supabase/migrations/20261206010000_show_call_time_address_and_to_book.sql`
- Modify: `app/services/shows-service.ts`
- Modify: `app/services/__tests__/shows-service.test.ts`

**Steps:**
1. Create `supabase/migrations/20261206010000_show_call_time_address_and_to_book.sql`:
   ```sql
   -- =====================================================
   -- SHOW CALL TIME, ADDRESS & "TO BOOK" PERFORMERS
   -- =====================================================

   ALTER TABLE public.shows
     ADD COLUMN IF NOT EXISTS call_time_offset_minutes INTEGER NOT NULL DEFAULT 15
       CHECK (call_time_offset_minutes >= 0),
     ADD COLUMN IF NOT EXISTS address TEXT;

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

   DROP POLICY IF EXISTS "Show collaborators can view to-book performers" ON public.show_to_book_performers;
   CREATE POLICY "Show collaborators can view to-book performers" ON public.show_to_book_performers
     FOR SELECT USING (
       public.get_user_show_role(auth.uid(), show_id) IS NOT NULL
     );

   DROP POLICY IF EXISTS "Show editors can insert to-book performers" ON public.show_to_book_performers;
   CREATE POLICY "Show editors can insert to-book performers" ON public.show_to_book_performers
     FOR INSERT WITH CHECK (
       public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
     );

   DROP POLICY IF EXISTS "Show editors can update to-book performers" ON public.show_to_book_performers;
   CREATE POLICY "Show editors can update to-book performers" ON public.show_to_book_performers
     FOR UPDATE USING (
       public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
     );

   DROP POLICY IF EXISTS "Show editors can delete to-book performers" ON public.show_to_book_performers;
   CREATE POLICY "Show editors can delete to-book performers" ON public.show_to_book_performers
     FOR DELETE USING (
       public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
     );
   ```

2. Write failing unit tests in `app/services/__tests__/shows-service.test.ts` (following the existing Supabase mock pattern in that file):
   - `getToBookPerformers('show-1')` queries `show_to_book_performers` with `.select('*, performer_profile:performer_profiles(id, user_id, stage_name, bio, specialties, profile_image_url)')`, `.eq('show_id', 'show-1')`, `.order('position', { ascending: true })`, `.order('created_at', { ascending: true })`.
   - `addToBookPerformer('show-1', 'perf-1', 0)` fetches `supabase.auth.getUser()`, inserts `{ show_id: 'show-1', performer_id: 'perf-1', position: 0, created_by: user?.id ?? null }`, and returns the joined row.
   - `removeToBookPerformer('tb-1')` deletes from `show_to_book_performers` where `id = 'tb-1'`.
   - `updateShow('show-1', { address: '123 Main St', call_time_offset_minutes: 30 })` passes those fields to `.update(...)`.

3. Run `npx jest app/services/__tests__/shows-service.test.ts` and verify the new tests fail.

4. Update `app/services/shows-service.ts`:
   - Add `address?: string | null;` and `call_time_offset_minutes?: number | null;` to `Show` and `CreateShowData` (note `UpdateShowData` is `Partial<Omit<CreateShowData, 'org_id'>>` so it inherits both automatically).
   - Export `ShowToBookPerformer`:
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
   - Add methods to `showsService`:
     - `getToBookPerformers(showId: string): Promise<{ data: ShowToBookPerformer[] | null; error: any }>`
     - `addToBookPerformer(showId: string, performerId: string, position: number): Promise<{ data: ShowToBookPerformer | null; error: any }>`
     - `removeToBookPerformer(id: string): Promise<{ error: any }>`

5. Run `npx jest app/services/__tests__/shows-service.test.ts` and verify all tests pass.
6. Commit: `feat(db): add show address, call time offset, and show_to_book_performers`

---

### Task 2: Message Template Formatting & Variables

**Complexity:** `routine`
**Consumes:** `app/routes/shows/manage/utils/message-template.ts`, `app/routes/shows/manage/utils/__tests__/message-template.test.ts`
**Produces:** Updated `DEFAULT_MESSAGE_TEMPLATE`, `DEFAULT_BOOKING_MESSAGE_TEMPLATE`, `formatShowDateOnly`, `formatShowTimeOnly`, `formatCallTime`, `GroupChatMessageVars`, `BookingMessageVars`, `renderGroupChatMessage`, `renderBookingMessage`

**Files:**
- Modify: `app/routes/shows/manage/utils/message-template.ts`
- Modify: `app/routes/shows/manage/utils/__tests__/message-template.test.ts`

**Steps:**
1. Update `app/routes/shows/manage/utils/__tests__/message-template.test.ts` with failing tests for:
   - `DEFAULT_MESSAGE_TEMPLATE === 'Thanks for agreeing to do [Show]!\n\nWhen: [Date], [Time]\nWhere: [Address]\n\nCall time is [CallTime]!'`
   - `DEFAULT_BOOKING_MESSAGE_TEMPLATE === 'Hey! Are you interested in doing [Show] on [Date] at [Time]?'`
   - `formatShowDateOnly('2026-12-20T20:00:00Z')` formats date without time, and returns raw string for invalid dates (`'not-a-date'`).
   - `formatShowTimeOnly('2026-12-20T20:00:00Z')` formats time, and returns `''` for invalid dates.
   - `formatCallTime`:
     - Default `15` minutes before show time (`2026-12-20T20:00:00` -> `7:45 PM`).
     - Custom offset (`30` -> `7:30 PM`, `0` -> `8:00 PM`).
     - Midnight wrap-around (`2026-12-20T00:10:00` with `15` -> `11:55 PM`).
     - Invalid date returns `''`.
   - `renderGroupChatMessage`: replaces `[Show]`, `[Date]`, `[Time]`, `[Address]`, `[CallTime]`, `[TicketLink]`; trims `address` and defaults null/undefined `address` to `''`; falls back to `DEFAULT_MESSAGE_TEMPLATE` when template is null/blank.
   - `renderBookingMessage`: replaces `[Show]`, `[Date]`, `[Time]`, `[Address]`, `[CallTime]`, `[TicketLink]` (and optional legacy `[Performer]` if present); falls back to `DEFAULT_BOOKING_MESSAGE_TEMPLATE` when template is null/blank.

2. Run `npx jest app/routes/shows/manage/utils/__tests__/message-template.test.ts` and verify failures.

3. Implement `app/routes/shows/manage/utils/message-template.ts`:
   ```ts
   export const DEFAULT_MESSAGE_TEMPLATE =
     'Thanks for agreeing to do [Show]!\n\nWhen: [Date], [Time]\nWhere: [Address]\n\nCall time is [CallTime]!';

   export const DEFAULT_BOOKING_MESSAGE_TEMPLATE =
     'Hey! Are you interested in doing [Show] on [Date] at [Time]?';

   export function formatShowDateOnly(showDateIso: string): string {
     const date = new Date(showDateIso);
     if (Number.isNaN(date.getTime())) {
       return showDateIso;
     }
     return date.toLocaleDateString(undefined, {
       weekday: 'long',
       month: 'short',
       day: 'numeric',
       year: 'numeric',
     });
   }

   export function formatShowTimeOnly(showDateIso: string): string {
     const date = new Date(showDateIso);
     if (Number.isNaN(date.getTime())) {
       return '';
     }
     return date.toLocaleTimeString([], {
       hour: 'numeric',
       minute: '2-digit',
     });
   }

   export function formatCallTime(showDateIso: string, offsetMinutes = 15): string {
     const date = new Date(showDateIso);
     if (Number.isNaN(date.getTime())) {
       return '';
     }
     const safeOffset = Number.isFinite(offsetMinutes) && offsetMinutes >= 0 ? offsetMinutes : 15;
     const callDate = new Date(date.getTime() - safeOffset * 60_000);
     return callDate.toLocaleTimeString([], {
       hour: 'numeric',
       minute: '2-digit',
     });
   }

   export function formatShowDateForMessage(showDateIso: string): string {
     const date = new Date(showDateIso);
     if (Number.isNaN(date.getTime())) {
       return showDateIso;
     }
     return `${formatShowDateOnly(showDateIso)} at ${formatShowTimeOnly(showDateIso)}`;
   }

   export interface GroupChatMessageVars {
     showTitle: string;
     showDateIso: string;
     address?: string | null;
     callTimeOffsetMinutes?: number | null;
     ticketUrl?: string | null;
   }

   export interface BookingMessageVars {
     showTitle: string;
     showDateIso: string;
     address?: string | null;
     callTimeOffsetMinutes?: number | null;
     ticketUrl?: string | null;
     performerName?: string;
     performanceTime?: string | null;
   }

   function applyCommonTemplateVars(
     source: string,
     vars: GroupChatMessageVars
   ): string {
     const formattedDate = formatShowDateOnly(vars.showDateIso);
     const formattedTime = formatShowTimeOnly(vars.showDateIso);
     const address = vars.address?.trim() ?? '';
     const callTime = formatCallTime(vars.showDateIso, vars.callTimeOffsetMinutes ?? 15);
     const ticketLink = vars.ticketUrl?.trim() ?? '';

     return source
       .replaceAll('[Date]', formattedDate)
       .replaceAll('[Time]', formattedTime)
       .replaceAll('[Show]', vars.showTitle)
       .replaceAll('[Address]', address)
       .replaceAll('[CallTime]', callTime)
       .replaceAll('[TicketLink]', ticketLink);
   }

   export function renderGroupChatMessage(
     template: string | null | undefined,
     vars: GroupChatMessageVars
   ): string {
     const source = template && template.trim().length > 0 ? template : DEFAULT_MESSAGE_TEMPLATE;
     return applyCommonTemplateVars(source, vars);
   }

   export function renderBookingMessage(
     template: string | null | undefined,
     vars: BookingMessageVars
   ): string {
     const source =
       template && template.trim().length > 0 ? template : DEFAULT_BOOKING_MESSAGE_TEMPLATE;
     let rendered = applyCommonTemplateVars(source, vars);
     if (vars.performerName !== undefined) {
       rendered = rendered.replaceAll('[Performer]', vars.performerName);
     }
     return rendered;
   }
   ```

4. Run `npx jest app/routes/shows/manage/utils/__tests__/message-template.test.ts` and verify all tests pass.
5. Commit: `feat(shows): split [Date]/[Time] and add [Address]/[CallTime] template variables`

---

### Task 3: `ShowSettingsModal` Venue Address, Call Time Offset, and Variables Legend

**Complexity:** `routine`
**Consumes:** Task 1 (`Show.address`, `Show.call_time_offset_minutes`), Task 2 (`DEFAULT_MESSAGE_TEMPLATE`, `DEFAULT_BOOKING_MESSAGE_TEMPLATE`)
**Produces:** Updated `ShowSettingsModal` with `address` and `call_time_offset_minutes` inputs and updated `onSave` signature

**Files:**
- Modify: `app/routes/shows/manage/components/show-settings-modal.tsx`
- Modify: `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`

**Steps:**
1. Update `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`:
   - `prefills defaults when show settings are null`: asserts `Venue / Address` has value `''`, `Call Time (minutes before show)` has value `15`, and legend contains `[Show]`, `[Date]`, `[Time]`, `[Address]`, `[CallTime]`, `[TicketLink]` (and does NOT contain `[Performer]`).
   - `shows validation error on invalid call time offset`: entering `-5` or `'12.5'` or `''` and submitting shows an alert (`non-negative integer` / `call time`) and does not call `onSave`.
   - `saves normalized settings including address and call_time_offset_minutes`: fills `address` = `' 123 Main St '`, `call_time_offset_minutes` = `'30'`, `default_performer_time` = `'7'`, templates, and asserts `onSave` receives:
     ```ts
     {
       default_performer_time: '7m',
       address: '123 Main St',
       call_time_offset_minutes: 30,
       message_template: '...',
       booking_message_template: '...',
     }
     ```
   - Blank `address` saves as `null`.

2. Run `npx jest app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx` and verify failures.

3. Update `app/routes/shows/manage/components/show-settings-modal.tsx`:
   - Update `ShowSettingsModalProps['onSave']`:
     ```ts
     onSave: (updates: {
       default_performer_time: string;
       address: string | null;
       call_time_offset_minutes: number;
       message_template: string | null;
       booking_message_template: string | null;
     }) => Promise<void> | void;
     ```
   - Add state:
     - `address`: `useState(show.address ?? '')`
     - `callTimeOffset`: `useState(String(show.call_time_offset_minutes ?? 15))`
   - Sync both in `useEffect` when `open`, `show.id`, `show.address`, `show.call_time_offset_minutes` change.
   - Validate in `handleSubmit`:
     - Parse `callTimeOffset.trim()` as integer (`const parsedOffset = Number(callTimeOffset.trim())`). If `callTimeOffset.trim() === '' || !Number.isInteger(parsedOffset) || parsedOffset < 0`, set `validationError('Enter a valid call time offset (0 or more minutes).')` and return.
   - Render form controls:
     - `controlId="show-settings-address"`: `<Form.Label>Venue / Address</Form.Label>`, `<Form.Control type="text" placeholder="e.g. 123 Main St, Comedy Club" value={address} onChange={(e) => setAddress(e.target.value)} />`
     - `controlId="show-settings-call-time"`: `<Form.Label>Call Time (minutes before show)</Form.Label>`, `<Form.Control type="number" min={0} step={5} value={callTimeOffset} onChange={(e) => setCallTimeOffset(e.target.value)} />`
   - Update Available variables legend:
     - `[Show]` — Show title
     - `[Date]` — Date of the show
     - `[Time]` — Start time of the show
     - `[Address]` — Venue / address from show settings
     - `[CallTime]` — Calculated call time before the show
     - `[TicketLink]` — Ticket URL for that show date

4. Run `npx jest app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx` and verify all tests pass.
5. Commit: `feat(shows): add venue address and call time offset to ShowSettingsModal`

---

### Task 4: `LineupSlotCell` Removal of Per-Cell Booking Copy & Empty Slot Drop Target

**Complexity:** `routine`
**Consumes:** `app/routes/shows/manage/components/lineup-slot-cell.tsx`, `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`
**Produces:** `LineupSlotCell` without `onCopyBookingMessage` and with `draggableProps` drop-target support on empty cells

**Files:**
- Modify: `app/routes/shows/manage/components/lineup-slot-cell.tsx`
- Modify: `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`

**Steps:**
1. Update `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`:
   - Remove the old test that asserts `onCopyBookingMessage` is called when clicking `Copy booking message for ...`.
   - Add a test verifying that no button matching `/copy booking message/i` is rendered in an occupied `LineupSlotCell`.
   - Add a test verifying that an empty `LineupSlotCell` (`slotPerformersEntry={null}`) with `draggableProps={{ draggable: false, isDragOver: true, onDragStart: jest.fn(), onDragOver, onDragLeave, onDrop, onDragEnd: jest.fn() }}`:
     - Has class `is-drag-over` on `[data-testid="lineup-slot-cell-0"]`.
     - Calls `onDragOver`, `onDragLeave`, and `onDrop` when those events fire (and does NOT call them when `readOnly={true}`).

2. Run `npx jest app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx` and verify failures.

3. Update `app/routes/shows/manage/components/lineup-slot-cell.tsx`:
   - Remove `FaCopy` import, `onCopyBookingMessage` from `LineupSlotCellProps`, `copiedBooking` state, and the `{onCopyBookingMessage && (...)}` button block.
   - On the empty cell return (`!slotPerformersEntry` and `!isEditingName`), attach:
     - `className={`lineup-slot-cell lineup-slot-empty${!readOnly && draggableProps?.isDragOver ? ' is-drag-over' : ''}`}`
     - `onDragOver={readOnly ? undefined : draggableProps?.onDragOver}`
     - `onDragLeave={readOnly ? undefined : draggableProps?.onDragLeave}`
     - `onDrop={readOnly ? undefined : draggableProps?.onDrop}`

4. Run `npx jest app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx` and verify all tests pass.
5. Commit: `refactor(shows): remove per-cell booking copy and support drop on empty LineupSlotCell`

---

### Task 5: `ToBookDrawer` Component & Styles

**Complexity:** `routine`
**Consumes:** Task 1 (`ShowToBookPerformer`), `PerformerTypeahead`, `app/app.css`
**Produces:** `app/routes/shows/manage/components/to-book-drawer.tsx`, `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`, `.schedule-sheet-body` & `.to-book-drawer` CSS in `app/app.css`

**Files:**
- Modify: `app/app.css`
- Create: `app/routes/shows/manage/components/to-book-drawer.tsx`
- Create: `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`

**Steps:**
1. Create `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`:
   - Returns `null` (or hidden) when `open={false}`.
   - When `open={true}`, renders `"To Book"` header, count badge matching `items.length`, collapse button (`aria-label="Collapse To Book drawer"`), `PerformerTypeahead` (with `placeholder="Add performer to book..."`), and each item's `stage_name`.
   - Selecting a performer in `PerformerTypeahead` calls `onAddPerformer` with the selection; performers already in `items` are excluded via `activePerformerIdsOnDate`.
   - Clicking remove (`aria-label="Remove <stageName> from To Book"`) calls `onRemoveItem(item.id)`.
   - When `readOnly={true}`, `PerformerTypeahead` and remove buttons are not rendered, and cards have `draggable={false}`.
   - Firing `dragStart` on a card calls `onDragStartItem(item, event)`, and `dragEnd` calls `onDragEndItem()`.

2. Run `npx jest app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx` and verify it fails (module not found).

3. Add CSS to `app/app.css` right after `.schedule-sheet-scroll`:
   ```css
   .schedule-sheet-body {
     display: flex;
     align-items: stretch;
   }

   .schedule-sheet-body .schedule-sheet-scroll {
     flex: 1 1 auto;
     min-width: 0;
   }

   .to-book-drawer {
     width: 250px;
     flex: 0 0 250px;
     border-right: 1px solid #cbd5e1;
     background: #f8fafc;
     display: flex;
     flex-direction: column;
     max-height: calc(100vh - 210px);
   }

   .to-book-drawer-header {
     display: flex;
     align-items: center;
     justify-content: space-between;
     padding: 8px 10px;
     border-bottom: 1px solid #e2e8f0;
     background: #f1f5f9;
   }

   .to-book-drawer-list {
     flex: 1 1 auto;
     overflow-y: auto;
     padding: 6px 8px;
     display: flex;
     flex-direction: column;
     gap: 6px;
   }

   .to-book-card {
     display: flex;
     align-items: center;
     gap: 6px;
     padding: 6px 8px;
     background: #ffffff;
     border: 1px solid #cbd5e1;
     border-radius: 6px;
     font-size: 12.5px;
     cursor: grab;
   }

   .to-book-card:active {
     cursor: grabbing;
   }
   ```

4. Create `app/routes/shows/manage/components/to-book-drawer.tsx`:
   ```tsx
   import React, { useMemo } from 'react';
   import { Badge, Button } from 'react-bootstrap';
   import { FaChevronLeft, FaGripVertical, FaTimes } from 'react-icons/fa';
   import type { ShowToBookPerformer } from '~/services/shows-service';
   import type { PerformerProfile } from '~/services/performer-service';
   import type { PerformerStats } from '../utils/performer-stats';
   import { PerformerTypeahead, type PerformerTypeaheadSelection } from './performer-typeahead';

   export interface ToBookDrawerProps {
     open: boolean;
     onToggle: () => void;
     items: ShowToBookPerformer[];
     performersCatalog: PerformerProfile[];
     statsMap: Map<string, PerformerStats>;
     readOnly?: boolean;
     onAddPerformer: (selection: PerformerTypeaheadSelection) => void;
     onRemoveItem: (id: string) => void;
     onDragStartItem: (item: ShowToBookPerformer, e: React.DragEvent) => void;
     onDragEndItem: () => void;
   }
   ```
   - Renders `null` when `!open`.
   - Computes `existingIds = useMemo(() => new Set(items.map((i) => i.performer_id)), [items])`.
   - Renders `<aside className="to-book-drawer" aria-label="To Book drawer" data-testid="to-book-drawer">`, header with `To Book`, `<Badge bg="secondary">{items.length}</Badge>`, collapse button (`aria-label="Collapse To Book drawer"`), `<PerformerTypeahead placeholder="Add performer to book..." activePerformerIdsOnDate={existingIds} ... />` when `!readOnly`, and `.to-book-drawer-list` of `.to-book-card` items (with empty-state hint `"Add performers you want to book, then drag them onto any date."` when `items.length === 0`).

5. Run `npx jest app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx` and verify all tests pass.
6. Commit: `feat(shows): add collapsible ToBookDrawer component and styles`

---

### Task 6: `ScheduleSheet` Per-Date Booking Copy, Cross-Column DnD, and `ToBookDrawer` Integration

**Complexity:** `judgment`
**Consumes:** Task 2 (`renderBookingMessage`, `renderGroupChatMessage`), Task 4 (`LineupSlotCell` empty drop target & no per-cell copy), Task 5 (`ToBookDrawer`)
**Produces:** Updated `ScheduleSheet` with header booking copy, `"To Book (N)"` toolbar button + drawer, and unified `DragPayload` for same-column, cross-column, and to-book drops

**Files:**
- Modify: `app/routes/shows/manage/components/schedule-sheet.tsx`
- Modify: `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`

**Steps:**
1. Update `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`:
   - Add tests for:
     - **Per-date booking message copy button** in column header (`getByRole('button', { name: /copy booking message for/i })`): clicking copies `renderBookingMessage(currentShow.booking_message_template, { showTitle, showDateIso, address: currentShow.address, callTimeOffsetMinutes: currentShow.call_time_offset_minutes, ticketUrl: instance.ticket_url })` to clipboard. Also verify `viewer` role (`permissions.canManageLineup === false`) CAN still click the booking message copy button.
     - **Group chat message copy button** passes `address: currentShow.address` and `callTimeOffsetMinutes: currentShow.call_time_offset_minutes`.
     - **Cross-column drag-and-drop**: dragging a slot from column A (`inst-1`) and dropping onto an occupied slot or empty slot in column B (`inst-2`) invokes `onMoveSlotBetweenInstances('inst-1', 'slot-id', 'inst-2', targetPosition)`.
     - **Same-column drop onto empty slot**: dragging a slot from row 0 and dropping onto the empty row below the last performer in the same column reorders that slot to the end via `onReorderSlots`.
     - **"To Book" drawer toggle & drop**: clicking `"To Book (1)"` opens `ToBookDrawer`; dragging an item from `ToBookDrawer` and dropping onto a slot in `inst-2` invokes `onDropToBookPerformer(toBookItem, 'inst-2', targetPosition)`.

2. Run `npx jest app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` and verify new tests fail.

3. Update `app/routes/shows/manage/components/schedule-sheet.tsx`:
   - Import `FaPaperPlane`, `FaBookmark` (or `FaListUl`) from `react-icons/fa`, `ShowToBookPerformer` from `~/services/shows-service`, and `ToBookDrawer` from `./to-book-drawer`.
   - Extend `ScheduleSheetProps` (keep new props optional with safe defaults so existing tests that don't pass them continue working):
     ```ts
     toBookPerformers?: ShowToBookPerformer[];
     onAddToBookPerformer?: (selection: PerformerTypeaheadSelection) => void;
     onRemoveToBookPerformer?: (id: string) => void;
     onMoveSlotBetweenInstances?: (
       sourceInstanceId: string,
       sourceSlotId: string,
       targetInstanceId: string,
       targetPosition: number
     ) => void;
     onDropToBookPerformer?: (
       item: ShowToBookPerformer,
       targetInstanceId: string,
       targetPosition: number
     ) => void;
     ```
   - Add state:
     - `copiedBookingFor: string | null`
     - `toBookOpen: boolean` (default `false`, or `typeof window !== 'undefined' ? window.innerWidth >= 768 : true` — call: default `false` or open? Let's default `false` on narrow `< 768px` and `true` on desktop `>= 768px` if `toBookPerformers` is provided, or `false` if `onAddToBookPerformer` is not passed so existing layout tests aren't surprised. Wait: let's check existing `schedule-sheet.test.tsx` first — defaulting `toBookOpen` to `false` and opening via the `"To Book (N)"` button guarantees zero surprise for existing tests and keeps narrow viewports clean! Let's record that call.)
     - Replace `DragState` with unified `DragPayload`:
       ```ts
       type DragPayload =
         | { kind: 'slot'; instanceId: string; slotId: string; visibleIndex: number; performerId: string; stageName: string }
         | { kind: 'to-book'; item: ShowToBookPerformer };
       ```
   - In column header action buttons (right next to `"Copy group chat message"`):
     - Update `"Copy group chat message"` to pass `address: currentShow.address` and `callTimeOffsetMinutes: currentShow.call_time_offset_minutes`.
     - Add `"Copy booking message"` button:
       ```tsx
       <button
         type="button"
         className="btn btn-link btn-sm text-secondary p-0"
         title="Copy booking message"
         aria-label={`Copy booking message for ${dateText}`}
         onClick={() => {
           const msg = renderBookingMessage(currentShow.booking_message_template, {
             showTitle: currentShow.title,
             showDateIso: instance.show_date,
             address: currentShow.address,
             callTimeOffsetMinutes: currentShow.call_time_offset_minutes,
             ticketUrl: instance.ticket_url,
           });
           void copyToClipboard(msg, () => {
             setCopiedBookingFor(instance.id);
             setTimeout(() => {
               setCopiedBookingFor((prev) => (prev === instance.id ? null : prev));
             }, 2000);
           });
         }}
       >
         {copiedBookingFor === instance.id ? (
           <FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />
         ) : (
           <FaPaperPlane aria-hidden="true" style={{ fontSize: '12px' }} />
         )}
       </button>
       ```
   - In `.schedule-sheet-toolbar` (next to `Roster & Stats`):
     - Add `<Button size="sm" variant={toBookOpen ? 'light' : 'outline-light'} onClick={() => setToBookOpen((p) => !p)} ...>To Book ({toBookPerformers.length})</Button>`.
   - Wrap `.schedule-sheet-scroll` in `<div className="schedule-sheet-body">` with `<ToBookDrawer open={toBookOpen} ... />` as the first child.
   - Update `LineupSlotCell` `draggableProps`:
     - Remove `onCopyBookingMessage`.
     - For `entry` cells: `draggable: true` (when `permissions.canManageLineup`, so even a single performer in a column can be dragged to *another* column!).
     - For BOTH `entry` and empty cells: pass `onDragOver`, `onDragLeave`, `onDrop` when `permissions.canManageLineup`:
       - `onDragOver`: if `dragState` is set, `e.preventDefault()`, `e.dataTransfer.dropEffect = 'move'`, `setDragOver({ instanceId: col.instance.id, visibleIndex: rowIndex })`.
       - `onDrop`:
         - Determine `targetPosition = entry ? entry.position : col.lineup.length`.
         - If `dragState?.kind === 'slot'`:
           - If `dragState.instanceId === col.instance.id`:
             - If `entry`: `reorderWithinColumn(col.instance.id, dragState.visibleIndex, rowIndex)`.
             - If empty (`!entry`): `reorderWithinColumn(col.instance.id, dragState.visibleIndex, col.visibleLineup.length - 1)`.
           - Else (`dragState.instanceId !== col.instance.id`):
             - Call `onMoveSlotBetweenInstances?.(dragState.instanceId, dragState.slotId, col.instance.id, targetPosition)`.
         - Else if `dragState?.kind === 'to-book'`:
           - Call `onDropToBookPerformer?.(dragState.item, col.instance.id, targetPosition)`.
         - Clear `dragState` and `dragOver`.

4. Run `npx jest app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` and verify all tests pass.
5. Commit: `feat(shows): add header booking copy, ToBookDrawer toggle, and cross-column DnD to ScheduleSheet`

---

### Task 7: `ManageShow` Orchestration, Optimistic Handlers, and E2E Tests

**Complexity:** `judgment`
**Consumes:** Tasks 1–6 (`showsService`, `ShowSettingsModal`, `ScheduleSheet`, `ToBookDrawer`)
**Produces:** Complete end-to-end feature in `manage-shows.tsx`, unit/integration tests in `manage-shows.test.tsx`, and Playwright E2E coverage

**Files:**
- Modify: `app/routes/shows/manage/manage-shows.tsx`
- Modify: `app/routes/shows/manage/__tests__/manage-shows.test.tsx`
- Modify: `e2e/show-collaboration-ux.spec.ts`
- Create: `e2e/booking-to-book-dnd.spec.ts`

**Steps:**
1. Update `app/routes/shows/manage/__tests__/manage-shows.test.tsx`:
   - Mock `showsService.getToBookPerformers` (default returning `{ data: [], error: null }`), `showsService.addToBookPerformer`, and `showsService.removeToBookPerformer`.
   - Add tests for:
     - `handleMoveSlotBetweenInstances` success: inserts into target instance with `booking_status: 'pending'` and preserved `performance_time`, reorders target if inserted mid-list, deletes source slot, and updates `instancePerformers` + `bookingHistory`.
     - `handleMoveSlotBetweenInstances` duplicate guard: if performer is already active on target instance, sets error (`is already on this date's lineup`) and does NOT call `addPerformerToShowInstance` or `removePerformerFromShowInstance`.
     - `handleMoveSlotBetweenInstances` error rollback: if `addPerformerToShowInstance` or `removePerformerFromShowInstance` fails, rolls back state and sets saveState `'error'`.
     - `handleDropToBookPerformer`: adds performer to target instance and removes item from `toBookPerformers`; rejects with error if performer is already active on target instance without removing from `toBookPerformers`.

2. Run `npx jest app/routes/shows/manage/__tests__/manage-shows.test.tsx` and verify failures.

3. Update `app/routes/shows/manage/manage-shows.tsx`:
   - Import `ShowToBookPerformer` from `~/services/shows-service`.
   - Add `const [toBookPerformers, setToBookPerformers] = useState<ShowToBookPerformer[]>([]);`.
   - In `loadAllData`: fetch `showsService.getToBookPerformers?.(showId)` in `Promise.all` (gracefully defaulting to `[]` if method is absent in older mocks) and `setToBookPerformers`.
   - Update `handleSaveSettings` parameter type to include `address: string | null` and `call_time_offset_minutes: number`.
   - Implement `handleAddToBookPerformer(selection: PerformerTypeaheadSelection)`:
     - Resolve performer via `resolvePerformerFromSelection(selection)`.
     - Guard against duplicate `performer.id` in `toBookPerformers`.
     - Optimistically append temp `ShowToBookPerformer`, persist via `showsService.addToBookPerformer(show.id, performer.id, nextPos)`, replace temp row with saved row on success, rollback on error.
   - Implement `handleRemoveToBookPerformer(id: string)`:
     - Optimistically remove from `toBookPerformers`, persist via `showsService.removeToBookPerformer(id)`, rollback on error.
   - Implement `handleMoveSlotBetweenInstances(sourceInstanceId, sourceSlotId, targetInstanceId, targetPosition)`:
     - Guard `isTempId(sourceSlotId)` or `sourceInstanceId === targetInstanceId`.
     - Locate `sourceSlot` in `instancePerformers[sourceInstanceId]`.
     - Duplicate guard: check if `targetEntries` has an active (non-backup, `!isDroppedStatus`) slot with `performer_id === sourceSlot.performer_id`. If so, `setError(...)` and return.
     - Note: if `targetEntries` has a dropped/backup row for that performer, handle or insert cleanly; for standard move:
       - Create `tempId`, build `insertedEntry` with `show_instance_id: targetInstanceId`, `booking_status: 'pending'`, `performance_time: sourceSlot.performance_time || defaultPerformerTime`, `position: clampedPosition`, `performer_profile: sourceSlot.performer_profile`.
       - Compute target lineup with `insertedEntry` spliced at `clampedPosition` and compacted positions (`0..N-1`), and source lineup with `sourceSlotId` removed and compacted positions.
       - Inside `applyOptimisticMutation`:
         - Update `instancePerformers` (both source and target) and `bookingHistory`.
         - Persist: `addPerformerToShowInstance(...)` -> if error return error; update tempId -> savedId; if target has multiple items and inserted mid-list, call `reorderShowInstancePerformers(...)`; call `removePerformerFromShowInstance(sourceSlotId)` -> if error, trigger `loadAllData()` in rollback and return error.
   - Implement `handleDropToBookPerformer(item: ShowToBookPerformer, targetInstanceId: string, targetPosition: number)`:
     - Duplicate guard: if `item.performer_id` is already active on `targetInstanceId`, `setError(...)` and return without removing from `toBookPerformers`.
     - Optimistically add to `targetInstanceId` (at `targetPosition` or appended) and remove `item.id` from `toBookPerformers`; persist `addPerformerToShowInstance` (and reorder if needed) then `removeToBookPerformer(item.id)`; rollback both on error.
   - Pass `toBookPerformers`, `onAddToBookPerformer`, `onRemoveToBookPerformer`, `onMoveSlotBetweenInstances`, `onDropToBookPerformer` to `<ScheduleSheet />`.

4. Run full Jest suite + typecheck:
   - `npx jest`
   - `npm run typecheck`
   Verify 100% pass.

5. Update `e2e/show-collaboration-ux.spec.ts`:
   - Update step 4 (around lines 110-124) to test the updated Booking Message Template (`Booked for [Show] on [Date] at [Time]`) and click the column header button `getByRole('button', { name: /copy booking message for/i }).first()`, verifying clipboard text.

6. Create `e2e/booking-to-book-dnd.spec.ts`:
   - Test 1: Open Show Settings, set `Venue / Address` and `Call Time (minutes before show)`, save, copy booking message and group chat message from a show date header, and verify clipboard contains the address and calculated call time.
   - Test 2: Open `"To Book"` drawer, add a performer, drag-and-drop them onto a show date column, verify they appear in the lineup and are removed from `"To Book"`, and verify persistence after reload.
   - Test 3: Drag a performer from one show date column to another show date column and verify they move from source to target and persist across reload.

7. Commit: `feat(shows): wire cross-column DnD, To Book drawer, and E2E tests`
