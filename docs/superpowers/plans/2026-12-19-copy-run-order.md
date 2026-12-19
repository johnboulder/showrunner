# Copy Run Order Button per Show Date Column — Implementation Plan

> **For agentic workers:** Implement each task in order using TDD. Each task is self-contained with its spec, exact file paths, signatures, and verification steps.

**Goal:** Add a per-show-date-column **Copy Run Order** icon button in `ScheduleSheet` that copies active lineup performers formatted as `<stage_name> - <time>` (one per line, sorted by `position`, excluding dropped performers and backups) with per-column visual confirmation and clipboard error handling.

**Spec:** `docs/superpowers/specs/2026-12-19-copy-run-order-design.md`

---

## File Map

| Action | Path | Responsibility |
| --- | --- | --- |
| Create | `app/routes/shows/manage/utils/run-order.ts` | Pure `formatRunOrder(performers, defaultTime)` helper |
| Create | `app/routes/shows/manage/utils/__tests__/run-order.test.ts` | Unit tests for `formatRunOrder` |
| Modify | `app/routes/shows/manage/components/schedule-sheet.tsx` | Expose `activeEntries` in `columnData`, add `copiedRunOrderFor` state, render `FaListOl`/`FaCheck` copy button in column header |
| Modify | `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` | Component tests for button rendering, disabled states, clipboard copy, 2s confirmation timer, and `onCopyError` |
| Modify | `e2e/show-ux-improvements.spec.ts` | Playwright assertion verifying copied run order text in `ScheduleSheet` |

---

### Task 1: Pure `formatRunOrder` Helper and Unit Tests

- **Complexity:** `routine`
- **Consumes:**
  - `ShowInstancePerformer` type from `~/services/shows-service` (`app/services/shows-service.ts`)
  - `DEFAULT_PERFORMANCE_TIME` from `app/routes/shows/manage/utils/performance-time.ts`
  - `isDroppedStatus` from `app/routes/shows/manage/utils/performer-stats.ts`
- **Produces:**
  - `formatRunOrder(performers: ShowInstancePerformer[], defaultTime?: string): string` exported from `app/routes/shows/manage/utils/run-order.ts`
  - Passing unit test suite in `app/routes/shows/manage/utils/__tests__/run-order.test.ts`

#### Files
- Create: `app/routes/shows/manage/utils/__tests__/run-order.test.ts`
- Create: `app/routes/shows/manage/utils/run-order.ts`

#### Step 1 (Red): Write failing unit tests
Create `app/routes/shows/manage/utils/__tests__/run-order.test.ts` covering all spec cases:

```ts
import type { ShowInstancePerformer } from '~/services/shows-service';
import { formatRunOrder } from '../run-order';

const makePerformer = (
  id: string,
  position: number,
  overrides: Partial<ShowInstancePerformer> = {}
): ShowInstancePerformer => ({
  id,
  show_instance_id: 'inst-1',
  performer_id: `perf-${id}`,
  position,
  performance_role: null,
  booking_status: 'confirmed',
  payment_currency: 'USD',
  payment_status: 'unpaid',
  performance_time: '10m',
  invited_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  performer_profile: {
    id: `perf-${id}`,
    user_id: '',
    stage_name: `Performer ${id}`,
    specialties: [],
  },
  ...overrides,
});

describe('formatRunOrder', () => {
  it('formats active performers in ascending position order even when input is unsorted', () => {
    const input = [
      makePerformer('2', 2, {
        performance_time: '15m',
        performer_profile: { id: 'p2', user_id: '', stage_name: 'Bob', specialties: [] },
      }),
      makePerformer('1', 0, {
        performance_time: '10m',
        performer_profile: { id: 'p1', user_id: '', stage_name: 'Alice', specialties: [] },
      }),
    ];

    expect(formatRunOrder(input)).toBe('Alice - 10m\nBob - 15m');
  });

  it('does not mutate the input array', () => {
    const second = makePerformer('2', 1);
    const first = makePerformer('1', 0);
    const input = [second, first];

    formatRunOrder(input);

    expect(input[0]).toBe(second);
    expect(input[1]).toBe(first);
  });

  it('uses DEFAULT_PERFORMANCE_TIME ("10m") when performance_time is undefined, null, or blank', () => {
    const input = [
      makePerformer('1', 0, { performance_time: undefined }),
      makePerformer('2', 1, { performance_time: null as unknown as string }),
      makePerformer('3', 2, { performance_time: '   ' }),
    ];

    expect(formatRunOrder(input)).toBe(
      'Performer 1 - 10m\nPerformer 2 - 10m\nPerformer 3 - 10m'
    );
  });

  it('uses custom defaultTime when performance_time is unset, and falls back to "10m" if defaultTime is blank', () => {
    const input = [makePerformer('1', 0, { performance_time: '' })];

    expect(formatRunOrder(input, '7m')).toBe('Performer 1 - 7m');
    expect(formatRunOrder(input, '   ')).toBe('Performer 1 - 10m');
  });

  it('excludes dropped, cancelled, and declined performers', () => {
    const input = [
      makePerformer('1', 0, { booking_status: 'confirmed' }),
      makePerformer('2', 1, { booking_status: 'dropped' }),
      makePerformer('3', 2, { booking_status: 'cancelled' }),
      makePerformer('4', 3, { booking_status: 'declined' }),
      makePerformer('5', 4, { booking_status: 'pending' }),
    ];

    expect(formatRunOrder(input)).toBe('Performer 1 - 10m\nPerformer 5 - 10m');
  });

  it('excludes backup performers', () => {
    const input = [
      makePerformer('1', 0, { performance_role: null }),
      makePerformer('2', 1, { performance_role: 'backup' }),
    ];

    expect(formatRunOrder(input)).toBe('Performer 1 - 10m');
  });

  it('falls back to "Unnamed Performer" when stage_name is missing or blank', () => {
    const input = [
      makePerformer('1', 0, { performer_profile: undefined }),
      makePerformer('2', 1, {
        performer_profile: { id: 'p2', user_id: '', stage_name: '   ', specialties: [] },
      }),
    ];

    expect(formatRunOrder(input)).toBe('Unnamed Performer - 10m\nUnnamed Performer - 10m');
  });

  it('returns empty string when input is empty or contains only dropped/backup entries', () => {
    expect(formatRunOrder([])).toBe('');
    expect(
      formatRunOrder([
        makePerformer('1', 0, { booking_status: 'dropped' }),
        makePerformer('2', 1, { performance_role: 'backup' }),
      ])
    ).toBe('');
  });
});
```

Run:
```bash
npm test -- app/routes/shows/manage/utils/__tests__/run-order.test.ts
```
Expected: FAIL (module `../run-order` not found).

#### Step 2 (Green): Implement `formatRunOrder`
Create `app/routes/shows/manage/utils/run-order.ts`:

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

#### Step 3 (Verify): Re-run unit tests
```bash
npm test -- app/routes/shows/manage/utils/__tests__/run-order.test.ts
```
Expected: PASS (all 8 tests pass).

#### Step 4: Commit
```bash
git add app/routes/shows/manage/utils/run-order.ts app/routes/shows/manage/utils/__tests__/run-order.test.ts
git commit -m "feat(shows): add formatRunOrder helper and unit tests"
```

---

### Task 2: `ScheduleSheet` Copy Run Order Button and Component Tests

- **Complexity:** `judgment`
- **Consumes:**
  - `formatRunOrder` from `app/routes/shows/manage/utils/run-order.ts` (Task 1)
- **Produces:**
  - `Copy run order for <dateText>` icon button in every show date column header of `ScheduleSheet` (`app/routes/shows/manage/components/schedule-sheet.tsx`)
  - Passing component tests in `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`

#### Files
- Modify: `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`
- Modify: `app/routes/shows/manage/components/schedule-sheet.tsx`

#### Step 1 (Red): Add failing component tests
In `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`, add tests covering:
1. Renders a `Copy run order for <dateText>` button for each show date column.
2. Disables the button when a column has zero active performers (both completely empty and when all entries are dropped or backups), and clicking it does not invoke `navigator.clipboard.writeText`.
3. Clicking the button on an active column copies the exact multi-line run order (`Name - Time` per line in `position` order), excluding dropped performers and backups, and falling back to `currentShow.default_performer_time` (or `DEFAULT_PERFORMANCE_TIME` `'10m'` when unset).
4. Shows `title="Copied"` (and `FaCheck` with `text-success`) scoped only to the clicked column, and clears back to `'Copy run order'` after 2000ms (verified with `jest.useFakeTimers()` / `act(() => jest.advanceTimersByTime(2000))`).
5. Calls `onCopyError` when `navigator.clipboard.writeText` rejects or `navigator.clipboard` is unavailable, without setting the copied state.

Note: When using `jest.useFakeTimers()` with `@testing-library/user-event`, pass `{ advanceTimers: jest.advanceTimersByTime }` to `userEvent.setup(...)` and restore real timers in `finally` (`jest.useRealTimers()`).

Run:
```bash
npm test -- app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx
```
Expected: FAIL (no button matching `/Copy run order for/i`).

#### Step 2 (Green): Update `ScheduleSheet`
In `app/routes/shows/manage/components/schedule-sheet.tsx`:

1. **Imports:**
   - Add `FaListOl` to the `react-icons/fa` import list.
   - Add `import { formatRunOrder } from '../utils/run-order';`.
2. **State (alongside `copiedMessageFor`, `copiedBookingFor`, `copiedTicketFor`):**
   ```ts
   const [copiedRunOrderFor, setCopiedRunOrderFor] = useState<string | null>(null);
   ```
3. **`columnData` `useMemo`:**
   - Include `activeEntries` in the returned object for each column (already computed at line 306).
4. **Column header render (`columnData.map((col) => { const { instance } = col; ... })`):**
   - Inside `<div className="d-flex justify-content-center align-items-center gap-2 mt-1">`, alongside the existing copy buttons:
   ```tsx
   <button
     type="button"
     className={`btn btn-link btn-sm p-0 ${col.activeCount === 0 ? 'text-muted opacity-50' : 'text-secondary'}`}
     disabled={col.activeCount === 0}
     title={
       col.activeCount === 0
         ? 'No active performers to copy'
         : copiedRunOrderFor === instance.id
           ? 'Copied'
           : 'Copy run order'
     }
     aria-label={`Copy run order for ${dateText}`}
     onClick={() => {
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
     }}
   >
     {copiedRunOrderFor === instance.id ? (
       <FaCheck className="text-success" aria-hidden="true" style={{ fontSize: '12px' }} />
     ) : (
       <FaListOl aria-hidden="true" style={{ fontSize: '12px' }} />
     )}
   </button>
   ```

#### Step 3 (Verify): Re-run component tests
```bash
npm test -- app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx
```
Expected: PASS.

#### Step 4: Commit
```bash
git add app/routes/shows/manage/components/schedule-sheet.tsx app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx
git commit -m "feat(shows): add Copy Run Order button to ScheduleSheet column headers"
```

---

### Task 3: Playwright E2E Coverage and Quality Gates

- **Complexity:** `routine`
- **Consumes:**
  - `Copy run order for <dateText>` button in `ScheduleSheet` (Task 2)
- **Produces:**
  - E2E regression check in `e2e/show-ux-improvements.spec.ts`
  - Verified Jest coverage (>= 80%), ESLint (0 errors), TypeScript typecheck, and Pages build

#### Files
- Modify: `e2e/show-ux-improvements.spec.ts`

#### Step 1: Add E2E assertion in `e2e/show-ux-improvements.spec.ts`
In `e2e/show-ux-improvements.spec.ts`, right after `pastePerf1`, `pastePerf2`, and `pastePerf3` are verified visible (around line 118, where `Default Performer Time` was configured to `'7m'`):

```ts
    // Copy run order & verify clipboard
    await page.getByRole('button', { name: /copy run order for/i }).first().click();
    const copiedRunOrder = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedRunOrder).toBe(
      `${manualPerf} - 7m\n${pastePerf1} - 7m\n${pastePerf2} - 7m\n${pastePerf3} - 7m`
    );
```

#### Step 2: Run full verification gates
Run all quality gates in order:
```bash
npm test -- --coverage
npm run lint
npm run typecheck
npm run build:pages
```
Expected:
- Jest global coverage >= 80% across branches, functions, lines, statements; all tests pass.
- ESLint exits 0 with 0 errors.
- `npm run typecheck` exits 0.
- `npm run build:pages` exits 0.

#### Step 3: Commit
```bash
git add e2e/show-ux-improvements.spec.ts
git commit -m "test(e2e): verify Copy Run Order button in show UX spec"
```
