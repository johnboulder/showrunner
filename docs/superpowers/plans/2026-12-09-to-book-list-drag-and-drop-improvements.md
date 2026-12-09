# To Book List Drag-and-Drop Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove up/down arrow buttons from `ToBookDrawer`, replace card-level drop indexing with cursor Y-midpoint insertion-index calculation (`0..items.length`), highlight between-row gaps via CSS pseudo-elements without layout shift, handle container gaps/`dragLeave`, and update Jest + Playwright tests.

**Architecture:** All runtime changes are localized to `app/routes/shows/manage/components/to-book-drawer.tsx` and `app/app.css`. `ToBookDrawer` computes `insertionIndex` (`0..items.length`) from `e.clientY` relative to card midpoints, suppresses no-op indicators (`insertionIndex === draggedIndex || insertionIndex === draggedIndex + 1`), applies `.to-book-card-drop-before` / `.to-book-card-drop-after` / `.to-book-card-dragging`, and converts `insertionIndex` to the splice target index expected by the existing `onReorderItems(fromIndex, toIndex)` prop.

**Tech Stack:** React 19, TypeScript, React Bootstrap, `react-icons/fa`, custom CSS (`app/app.css`), Jest + React Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-to-book-list-drag-and-drop-improvements-design.md`

---

## File Map

| File | Role | Tasks |
| --- | --- | --- |
| `app/app.css` | Add `position: relative` to `.to-book-card`; add `.to-book-card-dragging`, `.to-book-card-drop-before::before`, `.to-book-card-drop-after::after`; remove `.to-book-card-drop-target` | Task 1, Task 2 |
| `app/routes/shows/manage/components/to-book-drawer.tsx` | Export `resolveTargetIndex`, `getInsertionIndexForCard`, `getInsertionIndexForList`; remove `FaArrowUp`/`FaArrowDown` buttons; replace `dragOverIndex` with `insertionIndex`; wire card & list DnD handlers | Task 1, Task 2 |
| `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx` | Unit tests for insertion helpers, removal of arrow buttons, directional DnD placement, no-op drops, list gap/`dragLeave`, and `readOnly` behavior | Task 1, Task 2 |
| `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` | Update To Book reorder test to use DnD instead of `Move Alice down` button while preserving To Book → date column drop test | Task 3 |
| `app/routes/shows/manage/__tests__/manage-shows.test.tsx` | Update optimistic reorder & rollback test to use DnD on `.to-book-card` instead of `Move ... down` buttons | Task 3 |
| `e2e/booking-to-book-dnd.spec.ts` | Update E2E test to verify no arrow buttons exist, drag-and-drop reordering in both directions, drop indicator classes, `PATCH` persistence, and reload | Task 4 |

---

### Task 1: Add between-row insertion CSS styles and pure DnD index helpers

**Complexity:** `routine`
**Consumes:** Nothing (greenfield additions to `app/app.css`, `to-book-drawer.tsx`, and `to-book-drawer.test.tsx`)
**Produces:**
- Exported pure helpers in `app/routes/shows/manage/components/to-book-drawer.tsx`:
  - `resolveTargetIndex(fromIndex: number, insertAt: number): number | null`
  - `getInsertionIndexForCard(cardEl: HTMLElement, idx: number, clientY: number): number`
  - `getInsertionIndexForList(listEl: HTMLElement, clientY: number): number`
- CSS classes in `app/app.css`: `.to-book-card-dragging`, `.to-book-card-drop-before::before`, `.to-book-card-drop-after::after`, and `position: relative` on `.to-book-card`
- Unit tests for all three helpers in `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`

- [ ] **Step 1: Write failing unit tests for the three pure DnD helpers**

In `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`, update the import from `'../to-book-drawer'` to also import `resolveTargetIndex`, `getInsertionIndexForCard`, and `getInsertionIndexForList`, and add a `describe('ToBookDrawer DnD helpers', ...)` block:

```tsx
import {
  ToBookDrawer,
  resolveTargetIndex,
  getInsertionIndexForCard,
  getInsertionIndexForList,
} from '../to-book-drawer';
```

```tsx
  describe('ToBookDrawer DnD helpers', () => {
    it('resolveTargetIndex returns null for no-op insertions and converts directional indices', () => {
      expect(resolveTargetIndex(1, 1)).toBeNull();
      expect(resolveTargetIndex(1, 2)).toBeNull();
      expect(resolveTargetIndex(0, 2)).toBe(1);
      expect(resolveTargetIndex(0, 3)).toBe(2);
      expect(resolveTargetIndex(2, 0)).toBe(0);
      expect(resolveTargetIndex(2, 1)).toBe(1);
    });

    it('getInsertionIndexForCard returns idx for top half and idx + 1 for bottom half', () => {
      const card = document.createElement('div');
      card.getBoundingClientRect = () => ({
        top: 40,
        height: 34,
        bottom: 74,
        left: 0,
        right: 200,
        width: 200,
        x: 0,
        y: 40,
        toJSON: () => {},
      });

      // midpoint = 40 + 34 / 2 = 57
      expect(getInsertionIndexForCard(card, 1, 56)).toBe(1);
      expect(getInsertionIndexForCard(card, 1, 57)).toBe(2);
      expect(getInsertionIndexForCard(card, 1, 70)).toBe(2);
    });

    it('getInsertionIndexForList resolves gaps, cards, and below-last-card positions', () => {
      const list = document.createElement('div');
      [0, 1, 2].forEach((i) => {
        const card = document.createElement('div');
        card.className = 'to-book-card';
        card.getBoundingClientRect = () => ({
          top: i * 40,
          height: 34,
          bottom: i * 40 + 34,
          left: 0,
          right: 200,
          width: 200,
          x: 0,
          y: i * 40,
          toJSON: () => {},
        });
        list.appendChild(card);
      });

      expect(getInsertionIndexForList(list, 10)).toBe(0);  // top half of card 0 (mid=17)
      expect(getInsertionIndexForList(list, 37)).toBe(1);  // 6px gap between card 0 (bottom=34) and card 1 (top=40, mid=57)
      expect(getInsertionIndexForList(list, 77)).toBe(2);  // 6px gap between card 1 and card 2 (mid=97)
      expect(getInsertionIndexForList(list, 120)).toBe(3); // below last card
    });
  });
```

- [ ] **Step 2: Run Jest to verify the new tests fail**

Run: `npx jest app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`
Expected: FAIL because `resolveTargetIndex`, `getInsertionIndexForCard`, and `getInsertionIndexForList` are not exported yet.

- [ ] **Step 3: Implement and export the three helpers in `to-book-drawer.tsx`**

Add above `export function ToBookDrawer` in `app/routes/shows/manage/components/to-book-drawer.tsx`:

```ts
export function resolveTargetIndex(fromIndex: number, insertAt: number): number | null {
  if (insertAt === fromIndex || insertAt === fromIndex + 1) {
    return null;
  }
  return insertAt > fromIndex ? insertAt - 1 : insertAt;
}

export function getInsertionIndexForCard(cardEl: HTMLElement, idx: number, clientY: number): number {
  const rect = cardEl.getBoundingClientRect();
  const midpoint = rect.top + rect.height / 2;
  return clientY < midpoint ? idx : idx + 1;
}

export function getInsertionIndexForList(listEl: HTMLElement, clientY: number): number {
  const cards = listEl.querySelectorAll<HTMLElement>('.to-book-card');
  for (let i = 0; i < cards.length; i += 1) {
    const rect = cards[i].getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      return i;
    }
  }
  return cards.length;
}
```

- [ ] **Step 4: Add the between-row insertion CSS rules in `app/app.css`**

In `app/app.css` around line 103, add `position: relative;` to `.to-book-card` and add `.to-book-card-dragging`, `.to-book-card-drop-before::before`, and `.to-book-card-drop-after::after` (keep `.to-book-card-drop-target` until Task 2 removes its usage):

```css
.to-book-card {
  position: relative;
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

.to-book-card-dragging {
  opacity: 0.45;
}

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

- [ ] **Step 5: Run Jest and commit**

Run: `npx jest app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`
Expected: PASS (all existing and new helper tests pass).

Commit:
```bash
git add app/app.css app/routes/shows/manage/components/to-book-drawer.tsx app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx
git commit -m "feat(to-book): add insertion-index helpers and gap indicator CSS"
```

---

### Task 2: Implement cursor-midpoint DnD reordering, list gap handling, and remove arrow buttons in `ToBookDrawer`

**Complexity:** `judgment`
**Consumes:** `resolveTargetIndex`, `getInsertionIndexForCard`, `getInsertionIndexForList` from `to-book-drawer.tsx`; `.to-book-card-dragging`, `.to-book-card-drop-before`, `.to-book-card-drop-after` from `app/app.css` (from Task 1)
**Produces:**
- Updated `ToBookDrawer` in `app/routes/shows/manage/components/to-book-drawer.tsx`:
  - `FaArrowUp` / `FaArrowDown` imports and buttons removed
  - `insertionIndex` state replacing `dragOverIndex`
  - Card `onDragStart`, `onDragOver`, `onDrop`, `onDragEnd` and `.to-book-drawer-list` `onDragOver`, `onDragLeave`, `onDrop`
  - Class calculation (`to-book-card-dragging`, `to-book-card-drop-before`, `to-book-card-drop-after`, with no-op suppression)
- `.to-book-card-drop-target` removed from `app/app.css`
- Updated `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx` covering all directional DnD, no-op, list gap/`dragLeave`, arrow-removal, keyboard, and `readOnly` cases

- [ ] **Step 1: Update `to-book-drawer.test.tsx` with failing tests for the new `ToBookDrawer` behavior**

In `app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`, replace the `describe('Reordering', ...)` block with tests covering:
1. No `Move ... up` / `Move ... down` buttons are rendered.
2. `Alt+ArrowDown` and `Alt+ArrowUp` keyboard reordering still works.
3. A 4-item list (`tb-1`..`tb-4`) with a local helper `mockCardRects(cards)` that sets `getBoundingClientRect` on each `.to-book-card` to `{ top: i * 40, height: 34, bottom: i * 40 + 34, left: 0, right: 200, width: 200, x: 0, y: i * 40, toJSON: () => {} }`:
   - **Downward drag to top half:** `dragStart` on card 0, `dragOver` on card 2 with `{ clientY: 85 }` → card 2 has class `to-book-card-drop-before` and card 0 has `to-book-card-dragging`; `drop` on card 2 with `{ clientY: 85 }` → calls `onReorderItems(0, 1)`.
   - **Downward drag to bottom half (middle card & last card):**
     - `dragStart` on card 0, `dragOver` on card 2 with `{ clientY: 105 }` → card 3 has `to-book-card-drop-before`; `drop` on card 2 with `{ clientY: 105 }` → calls `onReorderItems(0, 2)`.
     - `dragStart` on card 0, `dragOver` on card 3 (last card) with `{ clientY: 145 }` → card 3 has `to-book-card-drop-after`; `drop` on card 3 with `{ clientY: 145 }` → calls `onReorderItems(0, 3)`.
   - **Upward drag to top half:** `dragStart` on card 2, `dragOver` on card 0 with `{ clientY: 5 }` → card 0 has `to-book-card-drop-before`; `drop` on card 0 with `{ clientY: 5 }` → calls `onReorderItems(2, 0)`.
   - **Upward drag to bottom half:** `dragStart` on card 2, `dragOver` on card 0 with `{ clientY: 25 }` → card 1 has `to-book-card-drop-before`; `drop` on card 0 with `{ clientY: 25 }` → calls `onReorderItems(2, 1)`.
   - **No-op drops:** `dragStart` on card 1, `dragOver` on bottom half of card 0 (`clientY: 25`) or top half of card 2 (`clientY: 85`) → no card has `to-book-card-drop-before` or `to-book-card-drop-after`; `drop` does not call `onReorderItems`.
   - **List container gap `dragOver` / `drop` & `dragLeave`:** `dragStart` on card 2, `dragOver` on `.to-book-drawer-list` at `clientY: 37` (gap between card 0 and card 1) → card 1 has `to-book-card-drop-before`; `dragLeave` on `.to-book-drawer-list` with `{ relatedTarget: document.body }` clears `to-book-card-drop-before`; `dragOver` again at `clientY: 37` and `drop` on `.to-book-drawer-list` calls `onReorderItems(2, 1)`.
   - **`dragEnd` cleanup:** `dragStart` on card 0 adds `to-book-card-dragging`; `dragEnd` clears `to-book-card-dragging` and any drop indicator classes.
4. `readOnly` mode: no `Move ...` buttons, ignores `Alt+ArrowDown`, ignores `dragStart`/`dragOver`/`drop` (no `onReorderItems` call, no `to-book-card-dragging` or drop indicator classes).

- [ ] **Step 2: Run Jest to verify the new tests fail**

Run: `npx jest app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`
Expected: FAIL (arrow buttons still rendered, `to-book-card-drop-target` used instead of `to-book-card-drop-before` / `to-book-card-drop-after`, etc.).

- [ ] **Step 3: Update `app/routes/shows/manage/components/to-book-drawer.tsx`**

1. Remove `FaArrowDown` and `FaArrowUp` from the `react-icons/fa` import:
   `import { FaChevronLeft, FaGripVertical, FaTimes } from 'react-icons/fa';`
2. Replace `const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);` with:
   `const [insertionIndex, setInsertionIndex] = useState<number | null>(null);`
3. On `<div className="to-book-drawer-list">`, add `onDragOver`, `onDragLeave`, and `onDrop`:
   ```tsx
   <div
     className="to-book-drawer-list"
     onDragOver={(e) => {
       if (!readOnly && onReorderItems && draggedIndex !== null) {
         e.preventDefault();
         setInsertionIndex(getInsertionIndexForList(e.currentTarget, e.clientY));
       }
     }}
     onDragLeave={(e) => {
       if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
         setInsertionIndex(null);
       }
     }}
     onDrop={(e) => {
       if (!readOnly && onReorderItems && draggedIndex !== null) {
         e.preventDefault();
         e.stopPropagation();
         const nextInsertion = insertionIndex ?? getInsertionIndexForList(e.currentTarget, e.clientY);
         const targetIndex = resolveTargetIndex(draggedIndex, nextInsertion);
         if (targetIndex !== null) {
           onReorderItems(draggedIndex, targetIndex);
         }
         setDraggedIndex(null);
         setInsertionIndex(null);
       }
     }}
   >
   ```
4. Inside `items.map((item, idx) => ...)`:
   - Compute:
     ```ts
     const isNoOpInsertion =
       draggedIndex !== null &&
       (insertionIndex === draggedIndex || insertionIndex === draggedIndex + 1);
     const showDropBefore = !isNoOpInsertion && insertionIndex === idx;
     const showDropAfter =
       !isNoOpInsertion && idx === items.length - 1 && insertionIndex === items.length;
     const isDragging = draggedIndex === idx;
     const cardClassName = [
       'to-book-card',
       isDragging ? 'to-book-card-dragging' : '',
       showDropBefore ? 'to-book-card-drop-before' : '',
       showDropAfter ? 'to-book-card-drop-after' : '',
     ]
       .filter(Boolean)
       .join(' ');
     ```
   - Update card handlers:
     - `onDragStart`:
       ```ts
       if (!readOnly) {
         setDraggedIndex(idx);
         setInsertionIndex(null);
         onDragStartItem(item, e);
       }
       ```
     - `onDragEnd`:
       ```ts
       setDraggedIndex(null);
       setInsertionIndex(null);
       if (!readOnly) {
         onDragEndItem();
       }
       ```
     - `onDragOver`:
       ```ts
       if (!readOnly && onReorderItems && draggedIndex !== null) {
         e.preventDefault();
         e.stopPropagation();
         setInsertionIndex(getInsertionIndexForCard(e.currentTarget, idx, e.clientY));
       }
       ```
     - `onDrop`:
       ```ts
       if (!readOnly && onReorderItems && draggedIndex !== null) {
         e.preventDefault();
         e.stopPropagation();
         const nextInsertion = getInsertionIndexForCard(e.currentTarget, idx, e.clientY);
         const targetIndex = resolveTargetIndex(draggedIndex, nextInsertion);
         if (targetIndex !== null) {
           onReorderItems(draggedIndex, targetIndex);
         }
         setDraggedIndex(null);
         setInsertionIndex(null);
       }
       ```
   - Remove the `{!readOnly && onReorderItems && (<div className="d-flex align-items-center gap-1 flex-shrink-0">...</div>)}` block containing `FaArrowUp` and `FaArrowDown`.

- [ ] **Step 4: Remove `.to-book-card-drop-target` from `app/app.css`**

Delete the obsolete `.to-book-card-drop-target { border-color: #2563eb; background: #eff6ff; }` rule from `app/app.css`.

- [ ] **Step 5: Run `to-book-drawer.test.tsx` and commit**

Run: `npx jest app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx`
Expected: PASS.

Commit:
```bash
git add app/app.css app/routes/shows/manage/components/to-book-drawer.tsx app/routes/shows/manage/components/__tests__/to-book-drawer.test.tsx
git commit -m "feat(to-book): replace arrow buttons with midpoint DnD and gap indicators"
```

---

### Task 3: Update `schedule-sheet.test.tsx` and `manage-shows.test.tsx` for DnD-only To Book reordering

**Complexity:** `routine`
**Consumes:** Updated `ToBookDrawer` from Task 2 (arrow buttons removed; midpoint DnD active)
**Produces:**
- Updated `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`
- Updated `app/routes/shows/manage/__tests__/manage-shows.test.tsx`
- Full Jest test suite and TypeScript typecheck passing

- [ ] **Step 1: Update `schedule-sheet.test.tsx`**

In `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`, update `'forwards onReorderToBookPerformers to ToBookDrawer while keeping date-drop intact'` (lines 513–555):
- After opening the To Book drawer (`await user.click(screen.getByRole('button', { name: /To Book \(2\)/i }));`), replace `await user.click(screen.getByRole('button', { name: 'Move Alice down' }));` with DnD events using mocked `getBoundingClientRect()`:

```tsx
    const card0 = screen.getByTestId('to-book-card-tb-1');
    const card1 = screen.getByTestId('to-book-card-tb-2');
    card0.getBoundingClientRect = () => ({
      top: 0,
      height: 34,
      bottom: 34,
      left: 0,
      right: 200,
      width: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    card1.getBoundingClientRect = () => ({
      top: 40,
      height: 34,
      bottom: 74,
      left: 0,
      right: 200,
      width: 200,
      x: 0,
      y: 40,
      toJSON: () => {},
    });

    const reorderDataTransfer = { effectAllowed: 'move', dropEffect: 'move', setData: jest.fn(), getData: jest.fn() };
    fireEvent.dragStart(card0, { dataTransfer: reorderDataTransfer });
    fireEvent.dragOver(card1, { clientY: 65, dataTransfer: reorderDataTransfer });
    fireEvent.drop(card1, { clientY: 65, dataTransfer: reorderDataTransfer });
    expect(onReorderToBookPerformers).toHaveBeenCalledWith(0, 1);
```
Keep the subsequent `tb-1` → `inst-feb` date-drop assertions intact.

- [ ] **Step 2: Update `manage-shows.test.tsx`**

In `app/routes/shows/manage/__tests__/manage-shows.test.tsx`, update `'reorders To Book performers optimistically and rolls back on error'` (lines 1098–1148):
- Add a helper inside the test to mock `getBoundingClientRect()` on the current `.to-book-card` elements (`top: idx * 40, height: 34`) before each drag:
  1. First reorder (success): drag `to-book-card-tb-1` (index 0) onto bottom half of `to-book-card-tb-2` (index 1, `clientY: 65`), asserting `mockShows.reorderToBookPerformers` is called with `[{ id: 'tb-2', position: 0 }, { id: 'tb-1', position: 1 }]` and DOM order becomes `tb-2`, `tb-1`.
  2. Second reorder (failure + rollback): mock rects on the reordered cards (`tb-2` at index 0 `top: 0`, `tb-1` at index 1 `top: 40`), drag `to-book-card-tb-2` (index 0) onto bottom half of `to-book-card-tb-1` (index 1, `clientY: 65`), assert `error-alert` shows `'Reorder failed'` and DOM order rolls back to `tb-2`, `tb-1`.

- [ ] **Step 3: Run full Jest suite and typecheck, then commit**

Run:
- `npx jest app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx app/routes/shows/manage/__tests__/manage-shows.test.tsx`
- `npm test`
- `npm run typecheck`

Expected: All Jest tests pass and `typecheck` exits 0.

Commit:
```bash
git add app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx app/routes/shows/manage/__tests__/manage-shows.test.tsx
git commit -m "test(to-book): update schedule-sheet and manage-shows tests for DnD reorder"
```

---

### Task 4: Update Playwright E2E test `e2e/booking-to-book-dnd.spec.ts` for DnD reordering & gap indicators

**Complexity:** `judgment`
**Consumes:** Updated `ToBookDrawer` and CSS from Tasks 1–2
**Produces:**
- Updated `e2e/booking-to-book-dnd.spec.ts` covering:
  - Assertion that `Move ... up` / `Move ... down` buttons do not exist in `to-book-drawer`
  - Downward drag-and-drop (card 0 → bottom half of card 1) and upward drag-and-drop (card 1 → top half of card 0) using card bounding boxes / `targetPosition`
  - Verification of `.to-book-card-drop-before` / `.to-book-card-drop-after` indicator classes during `dragover`
  - Verification of `PATCH` to `show_to_book_performers` and persisted order after `page.reload()`

- [ ] **Step 1: Update `e2e/booking-to-book-dnd.spec.ts`**

In `e2e/booking-to-book-dnd.spec.ts`, update `'persists To Book list reordering across reload'` (lines 178–222):
1. After waiting for the 2 `.to-book-card:not([data-testid*="temp-"])` cards:
   - Assert no arrow reorder buttons exist:
     ```ts
     await expect(page.getByTestId('to-book-drawer').getByRole('button', { name: /^Move /i })).toHaveCount(0);
     ```
2. Verify the between-row drop indicator class appears during `dragover` (e.g., dispatching `dragstart` on card 0 and `dragover` on bottom half of card 1 using card 1's `boundingBox()` `y + height * 0.8` to assert `toHaveClass(/to-book-card-drop-after/)`, then `dragend` to reset cleanly before the real browser `dragTo`).
3. Perform the real browser downward drag-and-drop (card 0 → bottom half of card 1) while awaiting the `PATCH` to `show_to_book_performers`:
   ```ts
   const cards = page.getByTestId('to-book-drawer').locator('.to-book-card');
   const card1Box = await cards.nth(1).boundingBox();
   expect(card1Box).not.toBeNull();

   const patchPromise = page.waitForResponse(
     (res) => res.url().includes('show_to_book_performers') && res.request().method() === 'PATCH' && res.ok()
   );
   await cards.nth(0).dragTo(cards.nth(1), {
     targetPosition: { x: card1Box!.width / 2, y: card1Box!.height * 0.8 },
   });
   await patchPromise;
   ```
   Assert `cards.nth(0)` contains `perfB` and `cards.nth(1)` contains `perfA`.
4. Also verify upward drag-and-drop or reload persistence:
   - Reload the page, re-open `To Book (2)`, verify `perfB` is at index 0 and `perfA` is at index 1.
   - Optionally drag `perfA` (index 1) to top half of `perfB` (`targetPosition: { x: box.width / 2, y: box.height * 0.2 }`), await `PATCH`, and assert `perfA` is back at index 0.

- [ ] **Step 2: Verify TypeScript compilation and run E2E test (if `.env.e2e` / dev server available)**

Run: `npm run typecheck`
If `.env.e2e` is configured in the environment, run `npx playwright test e2e/booking-to-book-dnd.spec.ts` (note in report if E2E environment is not available locally).

- [ ] **Step 3: Commit**

```bash
git add e2e/booking-to-book-dnd.spec.ts
git commit -m "test(e2e): update booking-to-book-dnd for drag-and-drop reordering"
```
