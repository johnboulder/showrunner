# Copy Run Order Button per Show Date Column — Design Spec

**Date:** 2026-12-19
**Status:** Draft
**Target:** `ScheduleSheet` (`app/routes/shows/manage/components/schedule-sheet.tsx`)

---

## 1. Intent & Why

Show producers frequently need to paste a clean, chronological run order (performer name + set length) into group chats, stage manager notes, call sheets, or venue docs right before or during a show. Today, `ScheduleSheet` has per-column buttons to copy the **group chat message**, **booking message**, and **ticket link**, but no way to copy the actual **lineup run order** with each performer's stage time. Producers must manually type out or transcribe names and set times from the spreadsheet.

Adding a one-click **Copy Run Order** button in each show date column header lets producers copy the active lineup for that date in a single click, formatted one performer per line with their stage time.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Provide a compact **Copy Run Order** icon button in every show date column header in `ScheduleSheet`.
- Format active lineup performers in `position` order as `<stage_name> - <time>`, separated by `\n`.
- Exclude dropped performers (`isDroppedStatus(p.booking_status)`) and backups (`p.performance_role === 'backup'`).
- Fall back to the show's `default_performer_time` and then `DEFAULT_PERFORMANCE_TIME` (`'10m'`) when a slot's `performance_time` is unset.
- Disable the button when a column has zero active performers (empty column, all-dropped, or backups-only).
- Copy via `navigator.clipboard.writeText`, show per-column `FaCheck` visual confirmation for ~2 seconds, and route clipboard failures through `onCopyError` without crashing.
- Extract a pure, unit-tested `formatRunOrder` helper and add component + E2E tests while keeping Jest coverage >= 80%, 0 ESLint errors, and a clean TypeScript/Pages build.

### Non-Goals
- Customizable run-order templates or user-configurable separators (unlike `message_template` / `booking_message_template`).
- Including show date headers, venue address, call times, or notes in the copied run order text.
- Including backups or dropped performers in the copied output (even when "Show Dropped Inline" is toggled on).
- Database schema, Supabase RLS, or route/service API changes.

### Anti-Goals
- Do **not** use raw emoji characters anywhere in UI or tooltips (per project convention, use `react-icons/fa`).
- Do **not** add a new callback prop to `ScheduleSheetProps` or wire clipboard logic in `manage-shows.tsx`; keep copy behavior self-contained in `ScheduleSheet` like the existing copy buttons.
- Do **not** mutate `instancePerformers` arrays in place when sorting.

---

## 3. Constraints

- **Stack:** React 19, React Router 7, TypeScript 5.9, React Bootstrap / Bootstrap 5, `react-icons/fa`.
- **Conventions (`CLAUDE.md`):**
  - Kebab-case filenames (`run-order.ts`, `run-order.test.ts`).
  - No export-only `index.ts` files.
  - Co-located tests in `__tests__/` directories.
  - Icons from `react-icons` only (no raw emojis).
- **Data Model (`ShowInstancePerformer` in `app/services/shows-service.ts`):**
  - `position: number` — 0-indexed lineup order.
  - `performance_role?: string | null` — `'backup'` marks backup slots.
  - `booking_status: BookingStatus` — `'dropped'`, `'cancelled'`, `'declined'` are dropped via `isDroppedStatus`.
  - `performance_time?: string` — e.g. `'10m'`, `'15m'`, `'1h'`.
  - `performer_profile?: { stage_name?: string }` — performer display name.
- **Auth / Permissions:**
  - Existing copy buttons in `ScheduleSheet` column headers (group chat message, booking message, ticket link) are available to all users who can view the schedule, including read-only collaborators (`!permissions.canManageDates` / `!permissions.canManageLineup`). Copy Run Order follows the same pattern.
- **Quality Gates:**
  - Jest global coverage >= 80% (branches, functions, lines, statements).
  - 0 ESLint errors on modified/added files.
  - Clean `npm run typecheck` and `npm run build:pages`.

---

## 4. Existing Codebase Behavior

In `app/routes/shows/manage/components/schedule-sheet.tsx`:
- `columnData` (`useMemo`, lines 292–332) groups `instancePerformers[instance.id] ?? []` into `backups` (`performance_role === 'backup'`, sorted by `position`) and `lineup` (`performance_role !== 'backup'`, sorted by `position`), then computes `activeEntries = lineup.filter((p) => !isDroppedStatus(p.booking_status))` and `totalMinutes` using `p.performance_time ?? currentShow.default_performer_time ?? DEFAULT_PERFORMANCE_TIME`.
- Each `<th>` header (lines 576–761) renders `formatInstanceHeader(instance.show_date)` (`month`, `dateText`, `dayAndTime`) and a centered icon action bar (`div.d-flex.justify-content-center.align-items-center.gap-2.mt-1`) with:
  1. Copy group chat message (`FaCommentDots` / `FaCheck`, `copiedMessageFor` state)
  2. Copy booking message (`FaPaperPlane` / `FaCheck`, `copiedBookingFor` state)
  3. Copy / Edit / Add ticket link (`FaTicketAlt` / `FaCheck` / `FaEdit`, `copiedTicketFor` state)
  4. Duplicate show date (`FaCopy`, gated on `permissions.canManageDates && onDuplicateInstance`)
- `copyToClipboard(text, onSuccess)` (lines 213–226) checks `navigator.clipboard?.writeText`, calls `await navigator.clipboard.writeText(text)`, invokes `onSuccess?.()`, or calls `onCopyError?.(...)` on unavailability or rejection.

---

## 5. Approaches Considered

### Option A (Chosen): Dedicated pure helper `formatRunOrder` in `app/routes/shows/manage/utils/run-order.ts` + column header button in `ScheduleSheet`
- Extract `formatRunOrder(performers, defaultTime)` into `app/routes/shows/manage/utils/run-order.ts` with co-located unit tests in `app/routes/shows/manage/utils/__tests__/run-order.test.ts`.
- Expose `activeEntries` from `columnData` in `ScheduleSheet` (already computed there), add `copiedRunOrderFor` state, and render a `btn btn-link btn-sm` icon button (`FaListOl` / `FaCheck`) in the column header action bar using `copyToClipboard`.
- **Pros:**
  - Mirrors the exact architecture of `message-template.ts`, `performance-time.ts`, and `performer-stats.ts`.
  - Keeps `ScheduleSheet` concise and makes all formatting/filtering/sorting edge cases trivially unit-testable without DOM rendering.
  - Zero changes to `ScheduleSheetProps` or `manage-shows.tsx`.

### Option B: Inline formatting inside `schedule-sheet.tsx` (or `performance-time.ts`)
- **Why it loses:**
  - Inlining in `schedule-sheet.tsx` bloats a 1,067-line component and forces full component renders to test formatting edge cases.
  - Adding it to `performance-time.ts` mixes concerns (`performance-time.ts` is strictly pure string parsing/normalization/duration formatting with no dependency on `ShowInstancePerformer` or `isDroppedStatus`).

### Option C: Parent-managed callback (`onCopyRunOrder`) in `manage-shows.tsx` or template in `message-template.ts`
- **Why it loses:**
  - Existing copy actions in `ScheduleSheet` are all self-contained using `copyToClipboard` and `onCopyError`; adding a parent prop introduces unnecessary boilerplate and inconsistency.
  - `message-template.ts` is for user-editable `[Token]` templates, whereas run order has a fixed, deterministic line-per-performer format.

---

## 6. Detailed Design

### 6.1 Pure Formatter Helper (`app/routes/shows/manage/utils/run-order.ts`)

```ts
import type { ShowInstancePerformer } from '~/services/shows-service';
import { DEFAULT_PERFORMANCE_TIME } from './performance-time';
import { isDroppedStatus } from './performer-stats';

/**
 * Formats active lineup performers into a newline-delimited run order string
 * (e.g. "Claire Sundbye - 10m"), sorted by `position` ascending.
 * Excludes dropped performers and backups.
 */
export function formatRunOrder(
  performers: ShowInstancePerformer[],
  defaultTime: string = DEFAULT_PERFORMANCE_TIME
): string {
  const fallbackTime = defaultTime.trim() || DEFAULT_PERFORMANCE_TIME;

  return [...performers]
    .filter((p) => p.performance_role !== 'backup' && !isDroppedStatus(p.booking_status))
    .sort((a, b) => a.position - b.position)
    .map((p) => {
      const name = p.performer_profile?.stage_name?.trim() || 'Unnamed Performer';
      const time = p.performance_time?.trim() || fallbackTime;
      return `${name} - ${time}`;
    })
    .join('\n');
}
```

Behavior details:
- **Filtering:** Excludes `p.performance_role === 'backup'` and `isDroppedStatus(p.booking_status)` (`'dropped'`, `'cancelled'`, `'declined'`).
- **Ordering:** Sorts a shallow copy by `a.position - b.position` so callers passing unsorted arrays still get deterministic `position` order without mutating input.
- **Name fallback:** Uses `p.performer_profile?.stage_name?.trim() || 'Unnamed Performer'`, matching `LineupSlotCell` and the backups list in `ScheduleSheet`.
- **Time fallback:** Uses `p.performance_time?.trim()` if non-empty, otherwise `defaultTime.trim() || DEFAULT_PERFORMANCE_TIME` (`'10m'`).
- **Empty result:** Returns `''` when no active performers remain.

### 6.2 `ScheduleSheet` Changes (`app/routes/shows/manage/components/schedule-sheet.tsx`)

1. **Imports:**
   - Import `FaListOl` from `react-icons/fa`.
   - Import `formatRunOrder` from `../utils/run-order`.
2. **State:**
   - Add `const [copiedRunOrderFor, setCopiedRunOrderFor] = useState<string | null>(null);` alongside `copiedMessageFor`, `copiedBookingFor`, and `copiedTicketFor`.
3. **`columnData`:**
   - Include `activeEntries` in the returned per-column object from `columnData` (it is already computed on line 306).
4. **Column Header Button:**
   - Place the button in the column header action bar (`div.d-flex.justify-content-center.align-items-center.gap-2.mt-1`) alongside the existing copy buttons.
   - Props & attributes:
     - `type="button"`
     - `className={`btn btn-link btn-sm p-0 ${col.activeCount === 0 ? 'text-muted opacity-50' : 'text-secondary'}`}`
     - `disabled={col.activeCount === 0}`
     - `aria-label={`Copy run order for ${dateText}`}`
     - `title={col.activeCount === 0 ? 'No active performers to copy' : 'Copy run order'}`
     - `onClick`:
       ```ts
       const text = formatRunOrder(
         col.activeEntries,
         currentShow.default_performer_time ?? DEFAULT_PERFORMANCE_TIME
       );
       if (!text) return;
       void copyToClipboard(text, () => {
         setCopiedRunOrderFor(instance.id);
         setTimeout(() => {
           setCopiedRunOrderFor((prev) => (prev === instance.id ? null : prev));
         }, 2000);
       });
       ```
   - Icon rendering:
     - When `copiedRunOrderFor === instance.id`: `<FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />` (or `data-testid={`copied-run-order-${instance.id}`}` if helpful, though testing via the button's `svg` or `Copied` accessible feedback is preferred — note: if we want screen-reader/test-friendly feedback without changing compact layout, we can also keep `aria-label` or `title` or render the `FaCheck` icon identically to `copiedMessageFor`, `copiedBookingFor`, and `copiedTicketFor`). Let's match the exact pattern of `copiedMessageFor` / `copiedBookingFor` / `copiedTicketFor`: `<FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />` vs `<FaListOl aria-hidden="true" style={{ fontSize: '12px' }} />`, and optionally update `title` to `'Copied'` while `copiedRunOrderFor === instance.id` so both visual icon and tooltip confirm the copy!

### 6.3 Data / Schema / Routes
- No database migrations, no Supabase queries, no service changes, and no route changes.

### 6.4 Error Handling & Edge Cases
- **Zero active performers (empty column, all dropped, or backups-only):** Button is `disabled`; clicking does nothing and `navigator.clipboard.writeText` is not called.
- **"Show Dropped Inline" toggled off or on:** Copy Run Order always excludes dropped performers regardless of `showDroppedInline`, because `col.activeEntries` filters out `isDroppedStatus(p.booking_status)`.
- **Clipboard API unavailable or rejected:** `copyToClipboard` catches the error, calls `onCopyError?.(...)`, returns `false`, and does **not** set `copiedRunOrderFor` or throw an unhandled rejection.
- **Multiple columns:** `copiedRunOrderFor` stores the `instance.id` of the copied column, so confirmation is scoped strictly to that column.

---

## 7. Testing Strategy

### 7.1 Unit Tests (Jest)
1. **`app/routes/shows/manage/utils/__tests__/run-order.test.ts`:**
   - Formats active performers in `position` order even when input array is unsorted (`"Alice - 10m\nBob - 15m"`).
   - Uses `DEFAULT_PERFORMANCE_TIME` (`'10m'`) when `performance_time` is `undefined`, `null`, or empty string `""`.
   - Respects custom `defaultTime` argument when `performance_time` is unset, and falls back to `'10m'` if `defaultTime` is blank.
   - Excludes dropped statuses (`'dropped'`, `'cancelled'`, `'declined'`).
   - Excludes backups (`performance_role === 'backup'`).
   - Falls back to `'Unnamed Performer'` when `performer_profile?.stage_name` is missing or blank.
   - Returns `""` when input is empty or contains only dropped/backup entries.
   - Does not mutate the input array.

2. **`app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`:**
   - Renders `Copy run order for <dateText>` button for each show date column.
   - Disables the button for a column with zero active performers (both completely empty and when all entries are dropped or backups).
   - Clicking the button copies the exact multi-line run order (`Name - Time` per line in `position` order), excluding dropped performers and backups, and using `default_performer_time` / `DEFAULT_PERFORMANCE_TIME` fallback.
   - Shows `FaCheck` (`text-success` / `title="Copied"`) confirmation scoped to the clicked column and clears it after 2000ms (verified with `jest.useFakeTimers()` or timer advance).
   - Surfaces clipboard rejection / unavailable clipboard via `onCopyError` without crashing or showing the check state.

### 7.2 E2E Tests (Playwright)
- **`e2e/show-ux-improvements.spec.ts`:**
  - In the existing `ScheduleSheet` UX flow (after performers with custom and default stage times are added to the lineup), click `getByRole('button', { name: /copy run order for/i }).first()`.
  - Read `navigator.clipboard.readText()` and assert it contains the expected `<Performer> - <Time>` lines in order.

### 7.3 Verification Commands
- `npm test -- --coverage` (verify Jest global coverage >= 80%)
- `npm run lint` (0 ESLint errors on modified/added files)
- `npm run typecheck`
- `npm run build:pages`

---

## 8. Calls Made

- **Call: Use `FaListOl` (idle) and `FaCheck` (copied) from `react-icons/fa`** — `FaCopy` is already used in the same column header button bar for "Duplicate show date"; `FaListOl` visually distinguishes "Copy run order" while matching the `FaCheck` confirmation pattern of the other three copy buttons.
- **Call: Place `formatRunOrder` in `app/routes/shows/manage/utils/run-order.ts`** — Matches the existing kebab-case utility modules (`date-parser.ts`, `fuzzy-match.ts`, `message-template.ts`, `performance-time.ts`, `performer-stats.ts`) and keeps `ScheduleSheet` focused on UI.
- **Call: Fallback chain `p.performance_time?.trim() || currentShow.default_performer_time?.trim() || DEFAULT_PERFORMANCE_TIME`** — Matches `ScheduleSheet`'s existing runtime calculation (`schedule-sheet.tsx:310`) while defaulting to `DEFAULT_PERFORMANCE_TIME` (`'10m'`) when neither is set.
- **Call: Stage name fallback `'Unnamed Performer'`** — Matches `LineupSlotCell` (`lineup-slot-cell.tsx:153`) and backups rendering (`schedule-sheet.tsx:1000`).
- **Call: Filter and sort inside `formatRunOrder` on a shallow copy** — Makes `formatRunOrder` safe and deterministic regardless of whether callers pre-filter or pre-sort.
- **Call: Keep button visible to all roles (including read-only viewers)** — Matches the other three copy buttons (`Copy group chat message`, `Copy booking message`, `Copy ticket link`) in the same column header bar.
- **Call: Extend `e2e/show-ux-improvements.spec.ts` for Playwright coverage** — That spec already tests the other `ScheduleSheet` header copy buttons with clipboard permissions enabled.
