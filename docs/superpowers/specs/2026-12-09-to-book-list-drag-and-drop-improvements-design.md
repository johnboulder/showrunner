# To Book List Drag-and-Drop Improvements — Design Specification

**Date:** 2026-12-09  
**Status:** Draft (Automated Feature Factory)

---

## 1. Intent and the Why

Producers use the **To Book** collapsible left drawer (`ToBookDrawer` in `/shows/:showId/manage`) as a prioritized shortlist of performers to drag onto show date columns in `ScheduleSheet`. Currently, reordering items within `ToBookDrawer` has three UX issues:

1. **Cluttered row controls:** Each `.to-book-card` renders `FaArrowUp` and `FaArrowDown` buttons alongside the drag handle (`FaGripVertical`) and remove button (`FaTimes`). The arrow buttons crowd the 250px-wide drawer and are redundant now that drag-and-drop reordering is supported.
2. **Inconsistent drag-and-drop placement (above vs. below):** `ToBookDrawer` currently passes `(draggedIndex, idx)` directly to `onReorderItems(fromIndex, toIndex)`, and `handleReorderToBookPerformers` in `app/routes/shows/manage/manage-shows.tsx` executes:
   ```ts
   const [moved] = nextList.splice(fromIndex, 1);
   nextList.splice(toIndex, 0, moved);
   ```
   Because `splice(fromIndex, 1)` shifts all indices after `fromIndex` left by 1, dropping onto target card `idx` places the dragged item **below** `idx` when dragging downward (`fromIndex < idx`), but **above** `idx` when dragging upward (`fromIndex > idx`).
3. **Unclear drop target indicator:** Highlighting the entire target card (`.to-book-card-drop-target`) does not communicate whether the performer will land above or below that card, and the 6px gaps between cards do not highlight as insertion points.

This specification removes the up/down arrow buttons from To Book rows, replaces card-level drop indexing with a cursor-position-based insertion-index model (`0..items.length`), and highlights the exact gap between rows (or before the first / after the last row) during drag.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Remove up/down arrow buttons:** Remove `FaArrowUp` and `FaArrowDown` buttons (and their imports) from `ToBookDrawer` so pointer reordering is exclusively drag-and-drop.
- **Consistent above/below placement:** Determine the exact `insertionIndex` (`0` to `items.length`) from the pointer's vertical position relative to each card's midpoint (top half → insert above; bottom half → insert below), and convert `insertionIndex` to the exact `toIndex` expected by `handleReorderToBookPerformers(fromIndex, toIndex)` regardless of drag direction.
- **Between-row gap highlighting:** Highlight the space between rows (or top edge of row 0 / bottom edge of the last row) with a crisp insertion indicator during drag-and-drop, with zero layout shift.
- **No dead zones & clean cross-target drag:** Handle `dragOver`/`drop` on `.to-book-drawer-list` (in addition to `.to-book-card`) so hovering in the 6px gaps or below the last card still resolves `insertionIndex`, and clear the indicator when dragging out of the drawer onto `ScheduleSheet` date columns.
- **Test coverage:** Update Jest unit/component tests (`to-book-drawer.test.tsx`, `schedule-sheet.test.tsx`, `manage-shows.test.tsx`) and Playwright E2E tests (`e2e/booking-to-book-dnd.spec.ts`) to cover drag-and-drop reordering, directional consistency, gap indicators, and removal of arrow buttons.

### Non-Goals
- Changing database schema, Supabase migrations, RLS policies, or `showsService.reorderToBookPerformers`.
- Changing `onReorderItems(fromIndex, toIndex)` prop signatures in `ToBookDrawer`, `ScheduleSheet`, or `manage-shows.tsx`.
- Changing drag-and-drop behavior for `LineupSlotCell` / `ScheduleSheet` date columns (this spec is scoped to intra-list reordering in `ToBookDrawer` while preserving dragging To Book cards onto date columns).
- Adding multi-select drag-and-drop or touch-polyfill libraries.

### Anti-Goals
- **Layout-shifting drop zones:** Expanding spacer `<div>`s between rows during drag causes the list to jump under the user's cursor and can flip the hovered target. The gap indicator must not shift card positions.
- **Breaking To Book → Date Column drag-and-drop:** Dragging a `.to-book-card` out of `ToBookDrawer` onto a `ScheduleSheet` date column must continue to work seamlessly, and leaving the drawer must clear any intra-list drop indicator.
- **Introducing a third-party DnD dependency:** Native HTML5 Drag-and-Drop is already used across `ToBookDrawer` and `ScheduleSheet`; adding `@dnd-kit` or similar would conflict with `e.dataTransfer` cross-component drops.

---

## 3. Constraints

1. **Stack:** React Router 7, React 19, TypeScript, React Bootstrap, custom CSS in `app/app.css`, Supabase (`show_to_book_performers`).
2. **Data Model & RLS:** No schema changes. `show_to_book_performers.position` (`INTEGER`) and `showsService.reorderToBookPerformers` remain unchanged; `manage-shows.tsx` continues to persist via `applyOptimisticMutation` with rollback on error.
3. **Permissions:** `readOnly={!permissions.canManageLineup}` (`viewer` role) must continue to disable `draggable`, ignore drag/drop/keyboard reorder events, and show no drop indicators.
4. **Code Conventions:**
   - Kebab-case file names, PascalCase component names, no barrel `index.ts` files.
   - `react-icons` only (no raw emoji characters).
   - Co-located Jest tests in `__tests__/`; Playwright E2E tests in `e2e/`.

---

## 4. Approaches

### Option A — Cursor Y-Midpoint Insertion Index + CSS Pseudo-Element Gap Indicator (Chosen)
- **How it works:**
  - Track `draggedIndex: number | null` and `insertionIndex: number | null` (`0 <= insertionIndex <= items.length`).
  - On `onDragOver` of card `idx`, compare `e.clientY` to `rect.top + rect.height / 2`:
    - Top half (`e.clientY < midpoint`) → `insertionIndex = idx` (insert **above** card `idx`).
    - Bottom half (`e.clientY >= midpoint`) → `insertionIndex = idx + 1` (insert **below** card `idx`).
  - On `onDragOver` of `.to-book-drawer-list` (when hovering in the 6px gap between cards or below the last card), compute `insertionIndex` from the child card bounding rects.
  - Suppress no-op indicators when `insertionIndex === draggedIndex || insertionIndex === draggedIndex + 1`.
  - Render the visual indicator via CSS `::before` / `::after` pseudo-elements (`.to-book-card-drop-before` / `.to-book-card-drop-after`) positioned in the existing 6px gap (`top: -4px` / `bottom: -4px`, `pointer-events: none`).
  - On drop, convert `insertionIndex` to `toIndex` for `onReorderItems(draggedIndex, toIndex)`:
    - `toIndex = insertionIndex > draggedIndex ? insertionIndex - 1 : insertionIndex`.
- **Pros:**
  - Consistent above/below placement regardless of upward or downward drag.
  - Zero layout shift; no extra DOM elements intercepting drag events.
  - Preserves existing `onReorderItems(fromIndex, toIndex)` contract and `.to-book-card` selectors.
- **Cons:**
  - Unit tests in jsdom must mock `getBoundingClientRect()` (which defaults to `{ top: 0, height: 0 }`) when testing top-half vs. bottom-half drops.

### Option B — Dedicated Drop-Zone Spacer `<div>` Elements Between Cards
- **How it works:** Render `items.length + 1` explicit drop-zone `<div>`s between cards and accept drops only on those spacers.
- **Cons:** 6px spacers are too small to hit comfortably without expanding on hover (which causes jarring layout shift), and dropping on a card body itself would do nothing.

### Option C — External DnD Library (`@dnd-kit/core`)
- **How it works:** Replace HTML5 DnD in `ToBookDrawer` with `@dnd-kit/core` sortable list.
- **Cons:** Adds bundle weight and breaks/complicates native HTML5 `e.dataTransfer` dragging from `ToBookDrawer` onto `ScheduleSheet` date columns (`LineupSlotCell`).

---

## 5. Design

### 5.1 Components & Data Flow

No changes to database schema, `shows-service.ts`, `schedule-sheet.tsx`, or `manage-shows.tsx` are required. All runtime changes are localized to `app/routes/shows/manage/components/to-book-drawer.tsx` and `app/app.css`.

#### `ToBookDrawer` (`app/routes/shows/manage/components/to-book-drawer.tsx`)

1. **Remove arrow buttons:**
   - Remove `FaArrowDown` and `FaArrowUp` imports from `react-icons/fa`.
   - Remove the `<div className="d-flex align-items-center gap-1 flex-shrink-0">` containing the `Move ${stageName} up` and `Move ${stageName} down` `<button>` elements.
   - Keep `FaGripVertical`, `stageName`, and `Remove ${stageName} from To Book` (`FaTimes`) button.
   - Keep `tabIndex={!readOnly && onReorderItems ? 0 : undefined}` and `onKeyDown` (`Alt+ArrowUp` / `Alt+ArrowDown`) for keyboard accessibility without visible arrow buttons.

2. **Insertion index state & helpers:**
   - Replace `const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);` with `const [insertionIndex, setInsertionIndex] = useState<number | null>(null);`.
   - Helper `resolveTargetIndex(fromIndex: number, insertAt: number): number | null`:
     - If `insertAt === fromIndex || insertAt === fromIndex + 1`, return `null` (no-op: item would remain in its current slot).
     - Return `insertAt > fromIndex ? insertAt - 1 : insertAt`.
   - Helper `getInsertionIndexForCard(cardEl: HTMLElement, idx: number, clientY: number): number`:
     - `const rect = cardEl.getBoundingClientRect();`
     - `const midpoint = rect.top + rect.height / 2;`
     - Return `clientY < midpoint ? idx : idx + 1`.
   - Helper `getInsertionIndexForList(listEl: HTMLElement, clientY: number): number`:
     - Query `listEl.querySelectorAll<HTMLElement>('.to-book-card')`.
     - Iterate cards `0..cards.length - 1`: for each card, if `clientY < rect.top + rect.height / 2`, return `i`.
     - If below all cards, return `cards.length`.

3. **Drag event handlers:**
   - **Card `onDragStart`:**
     - If `!readOnly`: `setDraggedIndex(idx); setInsertionIndex(null); onDragStartItem(item, e);`
   - **Card `onDragOver`:**
     - If `!readOnly && onReorderItems && draggedIndex !== null`:
       - `e.preventDefault(); e.stopPropagation();`
       - `const nextInsertion = getInsertionIndexForCard(e.currentTarget, idx, e.clientY);`
       - `setInsertionIndex(nextInsertion);`
   - **Card `onDrop`:**
     - If `!readOnly && onReorderItems && draggedIndex !== null`:
       - `e.preventDefault(); e.stopPropagation();`
       - `const nextInsertion = getInsertionIndexForCard(e.currentTarget, idx, e.clientY);`
       - `const targetIndex = resolveTargetIndex(draggedIndex, nextInsertion);`
       - If `targetIndex !== null`: `onReorderItems(draggedIndex, targetIndex);`
       - `setDraggedIndex(null); setInsertionIndex(null);`
   - **Card `onDragEnd`:**
     - `setDraggedIndex(null); setInsertionIndex(null);`
     - If `!readOnly`: `onDragEndItem();`
   - **List `.to-book-drawer-list` `onDragOver`:**
     - If `!readOnly && onReorderItems && draggedIndex !== null`:
       - `e.preventDefault();` (do not `stopPropagation()` unless needed; list is inside `ToBookDrawer` and not a date column).
       - `setInsertionIndex(getInsertionIndexForList(e.currentTarget, e.clientY));`
   - **List `.to-book-drawer-list` `onDragLeave`:**
     - If `!e.currentTarget.contains(e.relatedTarget as Node | null)`: `setInsertionIndex(null);`
   - **List `.to-book-drawer-list` `onDrop`:**
     - If `!readOnly && onReorderItems && draggedIndex !== null`:
       - `e.preventDefault(); e.stopPropagation();`
       - `const nextInsertion = insertionIndex ?? getInsertionIndexForList(e.currentTarget, e.clientY);`
       - `const targetIndex = resolveTargetIndex(draggedIndex, nextInsertion);`
       - If `targetIndex !== null`: `onReorderItems(draggedIndex, targetIndex);`
       - `setDraggedIndex(null); setInsertionIndex(null);`

4. **Card CSS classes & data attributes:**
   - Compute `isNoOpInsertion = draggedIndex !== null && (insertionIndex === draggedIndex || insertionIndex === draggedIndex + 1);`
   - Compute `showDropBefore = !isNoOpInsertion && insertionIndex === idx;`
   - Compute `showDropAfter = !isNoOpInsertion && idx === items.length - 1 && insertionIndex === items.length;`
   - Compute `isDragging = draggedIndex === idx;`
   - Apply classes on `.to-book-card`:
     - `to-book-card`
     - `to-book-card-dragging` when `isDragging`
     - `to-book-card-drop-before` when `showDropBefore`
     - `to-book-card-drop-after` when `showDropAfter`

### 5.2 Styling (`app/app.css`)

Replace `.to-book-card-drop-target` with:
- `.to-book-card`: add `position: relative;`
- `.to-book-card-dragging`: `opacity: 0.45;`
- `.to-book-card-drop-before::before` and `.to-book-card-drop-after::after`:
  ```css
  .to-book-card-drop-before::before,
  .to-book-card-drop-after::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    height: 3px;
    background: #2563eb;
    border-radius: 999px;
    box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.2);
    pointer-events: none;
    z-index: 2;
  }

  .to-book-card-drop-before::before {
    top: -4.5px;
  }

  .to-book-card-drop-after::after {
    bottom: -4.5px;
  }
  ```
Because `.to-book-drawer-list` has `gap: 6px` and `padding: 6px 8px`, `top: -4.5px` and `bottom: -4.5px` center the `3px` blue bar directly in the `6px` space between rows (and in the `6px` padding above the first row / below the last row) with zero layout shift.

### 5.3 Error & Edge Cases

- **No-op drop on own top/bottom half:** `resolveTargetIndex` returns `null`, no `onReorderItems` call or API request is made, and no gap indicator is shown.
- **Dragging out to `ScheduleSheet` date column:** `onDragLeave` on `.to-book-drawer-list` clears `insertionIndex`, and `onDragEnd` resets `draggedIndex` and `insertionIndex`, so `ScheduleSheet` drop handling works uninterrupted.
- **Single-item list:** Dragging the only item over itself yields `insertionIndex` of `0` or `1`, both equal to `draggedIndex` or `draggedIndex + 1`, so no indicator is shown and no reorder is triggered.
- **Optimistic reorder failure:** Handled by existing `handleReorderToBookPerformers` in `manage-shows.tsx` (rolls back `toBookPerformers` and displays `error-alert`).
- **`readOnly` mode:** `draggable={false}`, `onDragOver`/`onDrop` on list and cards are no-ops, no drop indicator classes are applied.

---

## 6. Testing Strategy

### Unit / Component Tests (Jest)
1. **`app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`:**
   - Assert `Move ... up` and `Move ... down` buttons are **not** rendered.
   - Retain `Alt+ArrowUp` / `Alt+ArrowDown` keyboard reorder test and `readOnly` test.
   - With a 3-item or 4-item list and mocked `getBoundingClientRect()` on cards (e.g., card `i` at `top: i * 40, height: 34`):
     - **Downward drag to top half:** Drag card `0` over top half of card `2` (`clientY = 85`) → `.to-book-card-drop-before` is applied to card `2`; drop calls `onReorderItems(0, 1)` (landing above card `2`).
     - **Downward drag to bottom half:** Drag card `0` over bottom half of card `2` (`clientY = 105`) → `.to-book-card-drop-after` (if last) or `.to-book-card-drop-before` on card `3` is applied; drop calls `onReorderItems(0, 2)` (landing below card `2`).
     - **Upward drag to top half:** Drag card `2` over top half of card `0` (`clientY = 5`) → `.to-book-card-drop-before` is applied to card `0`; drop calls `onReorderItems(2, 0)` (landing above card `0`).
     - **Upward drag to bottom half:** Drag card `2` over bottom half of card `0` (`clientY = 25`) → `.to-book-card-drop-before` is applied to card `1`; drop calls `onReorderItems(2, 1)` (landing below card `0`).
     - **No-op drop:** Drag card `1` over bottom half of card `0` or top half of card `2` → no drop indicator class applied, `onReorderItems` not called on drop.
     - **List gap / dragLeave:** `dragOver` on `.to-book-drawer-list` resolves `insertionIndex` and `dragLeave` outside the list clears indicator classes.
2. **`app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`:**
   - Update `'forwards onReorderToBookPerformers to ToBookDrawer while keeping date-drop intact'` to trigger drag-and-drop (e.g., `dragStart` on `tb-1`, `dragOver`/`drop` on bottom half of `tb-2` with mocked `getBoundingClientRect`) instead of clicking `'Move Alice down'`, verifying `onReorderToBookPerformers(0, 1)` and that dragging `tb-1` onto `inst-feb` still calls `onDropToBookPerformer`.
3. **`app/routes/shows/manage/__tests__/manage-shows.test.tsx`:**
   - Update `'reorders To Book performers optimistically and rolls back on error'` to trigger drag-and-drop reordering on `.to-book-card` instead of clicking `'Move Alice Comic down'` / `'Move Bob Laughs down'`.

### End-to-End Tests (Playwright in `e2e/`)
1. **`e2e/booking-to-book-dnd.spec.ts`:**
   - Update `'persists To Book list reordering across reload'`:
     - Verify no `Move ... up` / `Move ... down` buttons exist in `to-book-drawer`.
     - Add 3 performers (`perfA`, `perfB`, `perfC`) or 2 performers (`perfA`, `perfB`) and reorder via drag-and-drop (using mouse/drag coordinates targeting the bottom half of the target card for downward drag, and top half of the target card for upward drag).
     - Verify the between-row drop indicator class (`.to-book-card-drop-before` / `.to-book-card-drop-after`) appears during dragover.
     - Wait for the `PATCH` to `show_to_book_performers`, verify the new DOM order immediately and after `page.reload()`.

---

## 7. Calls Made

- **Call:** Keep `Alt+ArrowUp` and `Alt+ArrowDown` keyboard reordering on `.to-book-card` while removing the visible `FaArrowUp`/`FaArrowDown` buttons — satisfies the request to remove the up/down arrow buttons and make pointer reordering drag-and-drop only, while preserving keyboard accessibility and existing keyboard-reorder tests.
- **Call:** Use cursor Y-midpoint (top half = insert above, bottom half = insert below) mapped to an `insertionIndex` (`0..items.length`) and convert to splice target index in `ToBookDrawer` — keeps the existing `onReorderItems(fromIndex, toIndex)` prop and `manage-shows.tsx` `handleReorderToBookPerformers` untouched while guaranteeing identical above/below placement whether dragging upward or downward.
- **Call:** Render the between-row drop indicator via CSS `::before` / `::after` pseudo-elements (`.to-book-card-drop-before` / `.to-book-card-drop-after`) inside the existing 6px flex gap — avoids layout shift during drag, prevents extra DOM nodes from intercepting `dragOver`/`drop` events, and keeps `.to-book-card` selectors unchanged.
- **Call:** Also handle `onDragOver` and `onDrop` on `.to-book-drawer-list` container (computing `insertionIndex` from card bounding rects) and clear `insertionIndex` on `dragleave` outside the list — eliminates 6px dead zones between cards and prevents stale indicators when dragging a card out onto `ScheduleSheet` date columns.
- **Call:** Suppress the drop indicator on no-op insertion indices (`insertionIndex === draggedIndex || insertionIndex === draggedIndex + 1`) and add subtle `.to-book-card-dragging` styling on the dragged card — gives clear visual feedback without misleading users into thinking dropping on an adjacent gap to the item's own slot will move it.
