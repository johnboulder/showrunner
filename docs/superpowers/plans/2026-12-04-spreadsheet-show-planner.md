# Spreadsheet Show Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Showrunner's card-based show management UI with a compact, horizontally aligned spreadsheet show planner featuring inline typeahead, booking/drop statistics, per-slot stage times, drag-and-drop reordering, optimistic auto-save, and static GitHub Pages deployment with Supabase Email/Password auth.

**Architecture:** React Router 7 runs in static SPA mode (`ssr: false`) with subpath support (`VITE_BASE_PATH`) and a `404.html` fallback for GitHub Pages while keeping existing Supabase Email/Password authentication and org-scoped RLS intact (no DB schema migrations). `ManageShow` batch-loads show instances, joined lineup entries, performer profiles, and org booking history in parallel, rendering a purpose-built sticky table (`ScheduleSheet` + `LineupSlotCell` + `PerformerTypeahead` + `PerformerStatsDrawer`) where every cell mutation updates UI state optimistically and persists directly to `show_instance_performers` with snapshot rollback on failure.

**Tech Stack:** TypeScript 5.9, React 19, React Router 7 (`ssr: false`), Supabase JS v2, Bootstrap 5 / React Bootstrap 2, `react-icons` 5, Jest 29 + React Testing Library 16, GitHub Actions (`actions/deploy-pages@v4`).

**Spec:** `docs/superpowers/specs/2026-12-04-spreadsheet-show-planner-design.md`

## Global Constraints

- File names MUST use kebab-case (e.g., `schedule-sheet.tsx`, `performer-stats.ts`); component/class names MUST use PascalCase; do NOT create barrel `index.ts` files.
- Use `react-icons` for all icons—never render raw emoji characters in UI components.
- Jest enforces an 80% global coverage threshold across branches, functions, lines, and statements (`jest.config.cjs`).
- Keep existing Supabase Email/Password authentication and Row-Level Security intact; keep all OIDC/OAuth2 external providers and OAuth server settings disabled (`enabled = false` in `supabase/config.toml`).
- Zero database schema migrations: persist active lineup slots, dropped slots (`booking_status = 'dropped'`), and backup slots (`performance_role = 'backup'`) in `public.show_instance_performers`, respecting `UNIQUE(show_instance_id, performer_id)`.
- Fixed compact row height (`~30–32px`) with uniform slot alignment across date columns and no manual per-date Save/Discard buttons.

## Review Focus

1. **Case and whitespace variants of existing performer names** (e.g., typing `"  claire sundbye "` when `"Claire Sundbye"` exists): must resolve to the existing `PerformerProfile`, suppress `+ Add "..."`, and disable the option if `"Claire Sundbye"` is already active on that show date (tested in Task 4).
2. **Re-adding or promoting a Dropped or Backup performer on the same show date** (`UNIQUE(show_instance_id, performer_id)`): selecting a performer who already has a `'dropped'` or `performance_role = 'backup'` row on that `show_instance` must update that existing row into the active slot instead of inserting a duplicate row and failing with code `23505` (tested in Task 7).
3. **Dropped and Backup rows leaking into active runtime or spot totals**: rows with `booking_status` in `('dropped', 'cancelled', 'declined')` or `performance_role === 'backup'` must contribute `0` active spots and `0` minutes to the `Σ` summary row regardless of their saved `performance_time` (tested in Task 6).
4. **Invalid or empty stage time edits on blur** (e.g., clearing a time input to `""` or typing `"abc"`): must revert to the slot's previous valid `performance_time` without persisting `'0m'` or `''`, while bare positive integers like `'15'` normalize to `'15m'` (tested in Tasks 1 and 5).
5. **Supabase write error after an optimistic UI update**: failed slot add, status change, time update, delete, or reorder must roll state back to the pre-mutation snapshot and display a dismissible error alert (tested in Task 7).

---

### File Map

- **Create:**
  - `app/routes/shows/manage/utils/performer-stats.ts` + `__tests__/performer-stats.test.ts` — Pure status normalization and booking/drop statistics aggregation.
  - `app/routes/shows/manage/components/performer-typeahead.tsx` + `__tests__/performer-typeahead.test.tsx` — Inline keyboard-accessible autocomplete with performer stats and duplicate-on-date guard.
  - `app/routes/shows/manage/components/lineup-slot-cell.tsx` + `__tests__/lineup-slot-cell.test.tsx` — Option B compact cell (status stripe, drag/keyboard reorder, name/typeahead, stat micro-badges, stage time pill, contact log trigger, delete `×`).
  - `app/routes/shows/manage/components/performer-stats-drawer.tsx` + `__tests__/performer-stats-drawer.test.tsx` — Sortable/searchable `Offcanvas` roster and stats table with `All Org Shows` / `This Show` scope toggle.
  - `app/routes/shows/manage/components/schedule-sheet.tsx` + `__tests__/schedule-sheet.test.tsx` — Sticky spreadsheet grid, toolbar (show switcher, `Show Dropped Inline`, `Roster & Stats`, `+ Add Show Date`, save indicator), aligned slot rows, `Σ` totals, and collapsible `Backups` section.
  - `scripts/copy-spa-404.js` — Node build helper copying `build/client/index.html` to `build/client/404.html`.
  - `.github/workflows/deploy-pages.yml` — Static GitHub Pages build and deploy workflow.
- **Modify:**
  - `app/routes/shows/manage/utils/performance-time.ts` + `__tests__/performance-time.test.ts` — Accept bare minute integers and export `normalizePerformanceTime`.
  - `app/services/shows-service.ts` + `__tests__/shows-service.test.ts` — Add `'dropped'` status, batch instance+performer query, org booking history query, and batch reorder helper.
  - `app/services/performer-service.ts` + `__tests__/performer-service.test.ts` — Add `listAllPerformers()` for client-side typeahead and stats joins.
  - `.gitignore`, `react-router.config.ts`, `vite.config.ts`, `package.json`, `jest.setup.ts`, `app/config/supabase.ts` (+ test), `app/components/nav-bar.tsx` (+ test), `app/routes/_index.tsx` (+ test) — SPA build, subpath routing, and fast entry to `/shows`.
  - `app/app.css` — Compact spreadsheet layout, sticky column/header rules, and Option B status-stripe classes.
  - `app/routes/shows/manage/manage-shows.tsx` + `__tests__/*` — Optimistic controller wiring `ScheduleSheet` to services.
- **Delete (retired in Task 7 once `ManageShow` switches to `ScheduleSheet`):**
  - `app/routes/shows/manage/components/show-instance-card.tsx` + `__tests__/show-instance-card.test.tsx`
  - `app/routes/shows/manage/components/editable-list.tsx` + `__tests__/editable-list.test.tsx`
  - `app/routes/shows/manage/components/performer-status-badge.tsx` + `__tests__/performer-status-badge.test.tsx`

---

### Task 1: Stage Time Normalization & Performer Stats Pure Utilities

**Files:**
- Modify: `app/routes/shows/manage/utils/performance-time.ts`
- Modify: `app/routes/shows/manage/utils/__tests__/performance-time.test.ts`
- Create: `app/routes/shows/manage/utils/performer-stats.ts`
- Create: `app/routes/shows/manage/utils/__tests__/performer-stats.test.ts`

**Interfaces:**
- Consumes: none (pure TypeScript utilities).
- Produces:
  - In `performance-time.ts`:
    - `DEFAULT_PERFORMANCE_TIME = '10m'`
    - `parsePerformanceTime(value: string): number` (accepts `'10'`, `'10m'`, `'1h'`; trims outer whitespace; returns `0` for empty, negative, decimal, `'0'`, `'0m'`, or invalid units — note `'0m'` returns `0`)
    - `normalizePerformanceTime(value: string): string | null` (`'10' -> '10m'`, `'15m' -> '15m'`, `'1h' -> '1h'`; returns `null` when trimmed input is empty, zero, or invalid so callers revert to previous time)
    - `formatTotalRuntime(totalMinutes: number): string` (unchanged)
  - In `performer-stats.ts`:
    - `export type UiBookingStatus = 'unconfirmed' | 'confirmed' | 'dropped';`
    - `export type DbBookingStatus = 'pending' | 'confirmed' | 'dropped' | 'declined' | 'cancelled' | 'completed';`
    - `export interface StatsBookingRow { performer_id: string; booking_status: DbBookingStatus; performance_role?: string | null; show_id: string; show_date: string; }`
    - `export interface PerformerStats { performerId: string; bookedCount: number; confirmedCount: number; dropCount: number; lastBookedDate: string | null; }`
    - `isDroppedStatus(status: string): boolean` (`true` for `'dropped' | 'cancelled' | 'declined'`)
    - `isConfirmedStatus(status: string): boolean` (`true` for `'confirmed' | 'completed'`)
    - `toUiBookingStatus(status: string): UiBookingStatus`
    - `cycleDbBookingStatus(current: string): 'pending' | 'confirmed' | 'dropped'` (`unconfirmed -> 'confirmed'`, `confirmed -> 'dropped'`, `dropped -> 'pending'`)
    - `computePerformerStatsMap(rows: StatsBookingRow[], scopeShowId?: string): Map<string, PerformerStats>`

- [ ] **Step 1: Write failing tests for bare-number stage times and `normalizePerformanceTime` in `app/routes/shows/manage/utils/__tests__/performance-time.test.ts`**

Update the existing `'should return 0 for plain numbers without unit'` test and add `normalizePerformanceTime` cases:

```ts
import {
  DEFAULT_PERFORMANCE_TIME,
  parsePerformanceTime,
  normalizePerformanceTime,
  formatTotalRuntime,
} from '../performance-time';

// Replace plain-number invalid test with valid bare-minute test:
it('should parse plain positive integers as minutes', () => {
  expect(parsePerformanceTime('5')).toBe(5);
  expect(parsePerformanceTime(' 10 ')).toBe(10);
});

describe('normalizePerformanceTime', () => {
  it('normalizes bare positive integers to "{n}m"', () => {
    expect(normalizePerformanceTime('10')).toBe('10m');
    expect(normalizePerformanceTime(' 15 ')).toBe('15m');
  });

  it('preserves valid "{n}m" and "{n}h" strings', () => {
    expect(normalizePerformanceTime('8m')).toBe('8m');
    expect(normalizePerformanceTime('1h')).toBe('1h');
  });

  it('returns null for empty, zero, or invalid inputs (Review Focus #4)', () => {
    expect(normalizePerformanceTime('')).toBeNull();
    expect(normalizePerformanceTime('   ')).toBeNull();
    expect(normalizePerformanceTime('0')).toBeNull();
    expect(normalizePerformanceTime('0m')).toBeNull();
    expect(normalizePerformanceTime('abc')).toBeNull();
    expect(normalizePerformanceTime('-5m')).toBeNull();
  });

  it('exports DEFAULT_PERFORMANCE_TIME as "10m"', () => {
    expect(DEFAULT_PERFORMANCE_TIME).toBe('10m');
  });
});
```

- [ ] **Step 2: Write failing tests for `performer-stats.ts` in `app/routes/shows/manage/utils/__tests__/performer-stats.test.ts`**

```ts
import {
  isDroppedStatus,
  isConfirmedStatus,
  toUiBookingStatus,
  cycleDbBookingStatus,
  computePerformerStatsMap,
  type StatsBookingRow,
} from '../performer-stats';

describe('performer-stats utilities', () => {
  it('classifies and cycles booking statuses', () => {
    expect(isDroppedStatus('dropped')).toBe(true);
    expect(isDroppedStatus('cancelled')).toBe(true);
    expect(isDroppedStatus('declined')).toBe(true);
    expect(isDroppedStatus('pending')).toBe(false);

    expect(isConfirmedStatus('confirmed')).toBe(true);
    expect(isConfirmedStatus('completed')).toBe(true);
    expect(isConfirmedStatus('pending')).toBe(false);

    expect(toUiBookingStatus('pending')).toBe('unconfirmed');
    expect(toUiBookingStatus('confirmed')).toBe('confirmed');
    expect(toUiBookingStatus('cancelled')).toBe('dropped');

    expect(cycleDbBookingStatus('pending')).toBe('confirmed');
    expect(cycleDbBookingStatus('confirmed')).toBe('dropped');
    expect(cycleDbBookingStatus('dropped')).toBe('pending');
    expect(cycleDbBookingStatus('cancelled')).toBe('pending');
  });

  it('computes bookedCount, confirmedCount, dropCount, and lastBookedDate while ignoring backups', () => {
    const rows: StatsBookingRow[] = [
      { performer_id: 'p1', booking_status: 'confirmed', performance_role: null, show_id: 's1', show_date: '2026-01-06T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'pending', performance_role: 'feature', show_id: 's2', show_date: '2026-03-02T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'dropped', performance_role: null, show_id: 's1', show_date: '2026-04-06T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'cancelled', performance_role: null, show_id: 's2', show_date: '2026-02-03T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'pending', performance_role: 'backup', show_id: 's1', show_date: '2026-05-04T20:00:00Z' },
    ];

    const allMap = computePerformerStatsMap(rows);
    expect(allMap.get('p1')).toEqual({
      performerId: 'p1',
      bookedCount: 2,
      confirmedCount: 1,
      dropCount: 2,
      lastBookedDate: '2026-03-02T20:00:00Z',
    });

    const show1Map = computePerformerStatsMap(rows, 's1');
    expect(show1Map.get('p1')).toEqual({
      performerId: 'p1',
      bookedCount: 1,
      confirmedCount: 1,
      dropCount: 1,
      lastBookedDate: '2026-01-06T20:00:00Z',
    });
  });
});
```

- [ ] **Step 3: Run Jest on both utility test files to verify they fail**

Run: `npx jest app/routes/shows/manage/utils/__tests__/performance-time.test.ts app/routes/shows/manage/utils/__tests__/performer-stats.test.ts`
Expected: FAIL (`normalizePerformanceTime` undefined and `../performer-stats` module not found).

- [ ] **Step 4: Implement `performance-time.ts` and `performer-stats.ts`**

In `app/routes/shows/manage/utils/performance-time.ts`:
- Export `DEFAULT_PERFORMANCE_TIME = '10m'`.
- Trim `value` in `parsePerformanceTime(value: string): number`, matching `/^(\d+)([mh])?$/` (still rejecting internal spaces like `'5 m'`); treat missing unit as minutes.
- Implement `normalizePerformanceTime(value: string): string | null`: trim, match `/^(\d+)([mh])?$/`, return `null` if no match or parsed minutes `<= 0`; return `${amount}${unit ?? 'm'}`.

In `app/routes/shows/manage/utils/performer-stats.ts`:
- Implement all exported types and functions declared in **Interfaces** above. Skip rows with `performance_role === 'backup'`, filter to `row.show_id === scopeShowId` when `scopeShowId` is provided, and compare `new Date(row.show_date).getTime()` when picking `lastBookedDate` across non-dropped bookings.

- [ ] **Step 5: Run Jest on both utility test files to verify they pass**

Run: `npx jest app/routes/shows/manage/utils/__tests__/performance-time.test.ts app/routes/shows/manage/utils/__tests__/performer-stats.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/routes/shows/manage/utils/performance-time.ts app/routes/shows/manage/utils/__tests__/performance-time.test.ts app/routes/shows/manage/utils/performer-stats.ts app/routes/shows/manage/utils/__tests__/performer-stats.test.ts
git commit -m "Add bare-minute stage time normalization and performer stats utilities"
```

---

### Task 2: Batch Queries, Dropped Status & Full Roster Lookup in Services

**Files:**
- Modify: `app/services/shows-service.ts`
- Modify: `app/services/__tests__/shows-service.test.ts`
- Modify: `app/services/performer-service.ts`
- Modify: `app/services/__tests__/performer-service.test.ts`

**Interfaces:**
- Consumes: `StatsBookingRow`, `DbBookingStatus` from `~/routes/shows/manage/utils/performer-stats` (or define `export type BookingStatus = 'pending' | 'confirmed' | 'dropped' | 'declined' | 'cancelled' | 'completed'` in `shows-service.ts`).
- Produces:
  - In `app/services/shows-service.ts`:
    - `export type BookingStatus = 'pending' | 'confirmed' | 'dropped' | 'declined' | 'cancelled' | 'completed';` (used on `ShowInstancePerformer.booking_status`, `CreateShowInstancePerformerData.booking_status`, and `updatePerformerBookingStatus(id, status)` — setting `cancelled_at` when `status === 'cancelled' || status === 'dropped'`, and `confirmed_at` when `status === 'confirmed'`).
    - Update `performance_role?: string | null` on both `ShowInstancePerformer` and `CreateShowInstancePerformerData`.
    - `export interface BookingHistoryRow { id: string; show_instance_id: string; performer_id: string; booking_status: BookingStatus; performance_role?: string | null; show_id: string; show_date: string; }`
    - `showsService.getShowInstancesWithPerformers(showId: string): Promise<{ data: ShowInstance[] | null; error: any }>` — queries `show_instances` filtered by `show_id`, ordered by `show_date` ascending, joining `performers:show_instance_performers(*, performer_profile:performer_profiles!performer_id(id, user_id, stage_name, bio, specialties, hourly_rate, profile_image_url))`, and sorts each instance's `performers` array by `position` ascending in JS.
    - `showsService.getOrgBookingHistory(orgId?: string): Promise<{ data: BookingHistoryRow[] | null; error: any }>` — queries `show_instance_performers` selecting `id, show_instance_id, performer_id, booking_status, performance_role, show_instance:show_instances!inner(id, show_id, show_date, show:shows!inner(org_id))` (filtering `.eq('show_instance.show.org_id', orgId)` when `orgId` is provided) and flattens each row into `BookingHistoryRow`.
    - `showsService.reorderShowInstancePerformers(updates: Array<{ id: string; position: number }>): Promise<{ error: any }>` — runs `Promise.all` of `updateShowInstancePerformer(u.id, { position: u.position })` and returns `{ error: firstError ?? null }`.
  - In `app/services/performer-service.ts`:
    - `performerService.listAllPerformers(): Promise<{ data: PerformerProfile[] | null; error: any }>` — queries `performer_profiles.select('*').order('stage_name', { ascending: true })` and maps rows to `PerformerProfile[]`.

- [ ] **Step 1: Write failing service tests in `app/services/__tests__/shows-service.test.ts` and `app/services/__tests__/performer-service.test.ts`**

Add unit tests covering:
- `showsService.updatePerformerBookingStatus('sip-1', 'dropped')` sets `booking_status: 'dropped'` and populates `cancelled_at`.
- `showsService.getShowInstancesWithPerformers('show-1')` returns `ShowInstance[]` with `performers` sorted by `position` ascending (`[position 0, position 1]`) even when DB returns `[position 2, position 0]`, and propagates `{ data: null, error }` on failure.
- `showsService.getOrgBookingHistory('org-1')` filters by `'show_instance.show.org_id'` and flattens nested `show_instance` fields into `BookingHistoryRow[]`.
- `showsService.reorderShowInstancePerformers([{ id: 'a', position: 0 }, { id: 'b', position: 1 }])` updates each row and surfaces the first error if one fails.
- `performerService.listAllPerformers()` selects `'*'` ordered by `'stage_name'` ascending and transforms DB snake_case rows into `PerformerProfile[]`.

- [ ] **Step 2: Run Jest on both service test suites to verify new tests fail**

Run: `npx jest app/services/__tests__/shows-service.test.ts app/services/__tests__/performer-service.test.ts`
Expected: FAIL (`getShowInstancesWithPerformers`, `getOrgBookingHistory`, `reorderShowInstancePerformers`, and `listAllPerformers` are not functions).

- [ ] **Step 3: Implement the new methods in `app/services/shows-service.ts` and `app/services/performer-service.ts`**

Follow the exact signatures and query shapes in **Interfaces** above. Ensure `CreateShowInstancePerformerData.performance_role` accepts `string | null` so clearing `'backup'` to `null` on promotion is type-safe.

- [ ] **Step 4: Run Jest on both service test suites to verify all tests pass**

Run: `npx jest app/services/__tests__/shows-service.test.ts app/services/__tests__/performer-service.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/services/shows-service.ts app/services/__tests__/shows-service.test.ts app/services/performer-service.ts app/services/__tests__/performer-service.test.ts
git commit -m "Add batch lineup queries, dropped status, and full performer list to services"
```

---

### Task 3: Static SPA Build, Subpath Routing & GitHub Pages Workflow

**Files:**
- Modify: `.gitignore`
- Modify: `react-router.config.ts`
- Modify: `vite.config.ts`
- Modify: `package.json`
- Modify: `jest.setup.ts`
- Modify: `app/config/supabase.ts`
- Modify: `app/config/__tests__/supabase.test.ts`
- Modify: `app/components/nav-bar.tsx`
- Modify: `app/components/__tests__/nav-bar.test.tsx`
- Modify: `app/routes/_index.tsx`
- Modify: `app/routes/__tests__/_index.test.tsx`
- Create: `scripts/copy-spa-404.js`
- Create: `.github/workflows/deploy-pages.yml`

**Interfaces:**
- Consumes: existing `useAuth`, React Router `useNavigate` / `Navigate`.
- Produces:
  - `buildAppUrl(path: string): string` exported from `app/config/supabase.ts` — joins `window.location.origin`, normalized `BASE_URL` (`readBaseUrl()` reading `import.meta.env.BASE_URL` or `'/'`), and `path` without double slashes (e.g., origin `https://user.github.io`, `BASE_URL` `'/showrunner/'`, `path` `'/auth/verify'` → `'https://user.github.io/showrunner/auth/verify'`). Used by `authHelpers.signUp` (`buildAppUrl('/')`) and `authHelpers.resetPassword` (`buildAppUrl('/auth/verify')`).
  - `npm run build:pages` in `package.json`: `"react-router build && node scripts/copy-spa-404.js"`.

- [ ] **Step 1: Write failing tests in `app/config/__tests__/supabase.test.ts`, `app/components/__tests__/nav-bar.test.tsx`, and `app/routes/__tests__/_index.test.tsx`**

1. In `app/config/__tests__/supabase.test.ts`, add tests for `buildAppUrl`:
   ```ts
   expect(buildAppUrl('/auth/verify', 'https://example.github.io', '/showrunner/')).toBe(
     'https://example.github.io/showrunner/auth/verify'
   );
   expect(buildAppUrl('/', 'http://localhost:5173', '/')).toBe('http://localhost:5173/');
   ```
2. In `app/components/__tests__/nav-bar.test.tsx`, update the Sign In button test to assert React Router navigation (`useNavigate` mocked or `MemoryRouter` location transitioning to `/login`) instead of `window.location.href = '/login'`.
3. In `app/routes/__tests__/_index.test.tsx`, update the `Authenticated State` block to assert that when `isAuthenticated` is `true` (and `isRecoverySession` is `false`), `<Home />` redirects to `'/shows'` (`navigate('/shows', { replace: true })` or `<Navigate to="/shows" replace />`).

- [ ] **Step 2: Run Jest on those three test files to verify they fail**

Run: `npx jest app/config/__tests__/supabase.test.ts app/components/__tests__/nav-bar.test.tsx app/routes/__tests__/_index.test.tsx`
Expected: FAIL (`buildAppUrl` undefined, `NavBar` still mutating `window.location.href`, `Home` still rendering 4 dashboard cards instead of redirecting to `/shows`).

- [ ] **Step 3: Implement SPA configuration, subpath URLs, `NavBar`/`Home` updates, `copy-spa-404.js`, and `deploy-pages.yml`**

1. `.gitignore`: append `/.superpowers/` so brainstorm artifacts are never committed.
2. `react-router.config.ts`:
   ```ts
   import type { Config } from '@react-router/dev/config';

   export default {
     ssr: false,
     basename: process.env.VITE_BASE_PATH || '/',
   } satisfies Config;
   ```
3. `vite.config.ts`: pass `base: process.env.VITE_BASE_PATH || '/'` to `defineConfig`.
4. `jest.setup.ts`: add `BASE_URL: '/'` to both `globalThis.import.meta.env` and `globalThis.__IMPORT_META_ENV__`.
5. `app/config/supabase.ts`: export `buildAppUrl(path: string, origin = window.location.origin, baseUrl?: string): string` (reading `import.meta.env.BASE_URL` via a direct property access helper like `readViteVarDirect`, falling back to `'/'`) and use it in `authHelpers.signUp` and `authHelpers.resetPassword`.
6. `app/components/nav-bar.tsx`: use `const navigate = useNavigate();` and replace `window.location.href = '/login'` with `navigate('/login')`.
7. `app/routes/_index.tsx`: when `isAuthenticated` is `true`, return `<Navigate to="/shows" replace />` (removing dead `/schedule` and `/contacts` card buttons).
8. `scripts/copy-spa-404.js`: ES module script (`fs.copyFileSync('build/client/index.html', 'build/client/404.html')` with existence check and non-zero exit if `build/client/index.html` is missing). Add `"build:pages": "react-router build && node scripts/copy-spa-404.js"` to `package.json`.
9. `.github/workflows/deploy-pages.yml`: GitHub Actions workflow triggered on `push` to `main` and `workflow_dispatch`, setting `permissions: { contents: read, pages: write, id-token: write }`, running `npm ci` and `npm run build:pages` with `VITE_BASE_PATH: /${{ github.event.repository.name }}/`, `VITE_SUPABASE_URL: ${{ vars.VITE_SUPABASE_URL || secrets.VITE_SUPABASE_URL }}`, and `VITE_SUPABASE_ANON_KEY: ${{ vars.VITE_SUPABASE_ANON_KEY || secrets.VITE_SUPABASE_ANON_KEY }}`, uploading `./build/client` via `actions/upload-pages-artifact@v3` and deploying via `actions/deploy-pages@v4`.

- [ ] **Step 4: Run tests and verify static SPA build produces `build/client/index.html` and `build/client/404.html`**

Run: `npx jest app/config/__tests__/supabase.test.ts app/components/__tests__/nav-bar.test.tsx app/routes/__tests__/_index.test.tsx && npm run build:pages`
Expected: Jest PASS and `build/client/404.html` created cleanly with zero SSR server bundle requirement.

- [ ] **Step 5: Commit**

```bash
git add .gitignore react-router.config.ts vite.config.ts package.json jest.setup.ts app/config/supabase.ts app/config/__tests__/supabase.test.ts app/components/nav-bar.tsx app/components/__tests__/nav-bar.test.tsx app/routes/_index.tsx app/routes/__tests__/_index.test.tsx scripts/copy-spa-404.js .github/workflows/deploy-pages.yml
git commit -m "Configure static SPA build, subpath routing, and GitHub Pages workflow"
```

---

### Task 4: `PerformerTypeahead` Autocomplete Component

**Files:**
- Create: `app/routes/shows/manage/components/performer-typeahead.tsx`
- Create: `app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`

**Interfaces:**
- Consumes: `PerformerProfile` from `~/services/performer-service`; `PerformerStats` from `../utils/performer-stats`.
- Produces:
  - `export type PerformerTypeaheadSelection = { type: 'existing'; performer: PerformerProfile } | { type: 'new'; stageName: string };`
  - `export interface PerformerTypeaheadProps`:
    - `performers: PerformerProfile[]`
    - `statsMap: Map<string, PerformerStats>`
    - `activePerformerIdsOnDate: Set<string>` (performers already in an active slot on this show date, excluding the slot currently being edited)
    - `initialValue?: string`
    - `placeholder?: string`
    - `autoFocus?: boolean`
    - `onSelect: (selection: PerformerTypeaheadSelection) => void`
    - `onCancel: () => void`
  - `export function PerformerTypeahead(props: PerformerTypeaheadProps): React.JSX.Element`

- [ ] **Step 1: Write failing tests in `app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`**

Test cases:
1. Filters `performers` case-insensitively as the user types, ranking prefix matches ahead of substring matches, then by `bookedCount` descending, and renders stats text `Booked {bookedCount}× · {dropCount} drops · Last: {formattedDate}` (or `No bookings yet` when `bookedCount === 0 && dropCount === 0`).
2. Navigating with `ArrowDown` / `ArrowUp` and pressing `Enter` selects the highlighted existing performer (`onSelect({ type: 'existing', performer })`); pressing `Escape` calls `onCancel()`.
3. Typing a brand-new name `"New Comic"` shows `+ Add "New Comic"` and calls `onSelect({ type: 'new', stageName: 'New Comic' })` on `Enter` or click.
4. **Review Focus #1 (case/whitespace variant of existing name):** Typing `"  claire sundbye "` when `"Claire Sundbye"` (`id: 'p-claire'`) is in `performers` does NOT show `+ Add "claire sundbye"`; pressing `Enter` selects the existing `'p-claire'` profile—and if `'p-claire'` is in `activePerformerIdsOnDate`, marks the option disabled with `"Already on this date"` and does NOT fire `onSelect` on `Enter` or click.

- [ ] **Step 2: Run Jest to verify tests fail**

Run: `npx jest app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`
Expected: FAIL (`../performer-typeahead` module not found).

- [ ] **Step 3: Implement `PerformerTypeahead` in `app/routes/shows/manage/components/performer-typeahead.tsx`**

Use accessible combobox semantics (`role="combobox"`, `role="listbox"`, `role="option"`, `aria-disabled`), `onMouseDown={(e) => e.preventDefault()}` on dropdown items so clicking a suggestion fires before input `onBlur` cancels editing, and cap visible suggestions at 8 items for compactness. Use `react-icons/fa` (`FaPlus`, `FaExclamationTriangle`) for icons.

- [ ] **Step 4: Run Jest to verify tests pass**

Run: `npx jest app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/routes/shows/manage/components/performer-typeahead.tsx app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx
git commit -m "Add PerformerTypeahead component with inline booking and drop stats"
```

---

### Task 5: `LineupSlotCell` & `PerformerStatsDrawer` Components

**Files:**
- Create: `app/routes/shows/manage/components/lineup-slot-cell.tsx`
- Create: `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`
- Create: `app/routes/shows/manage/components/performer-stats-drawer.tsx`
- Create: `app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx`

**Interfaces:**
- Consumes:
  - `ShowInstancePerformer`, `BookingStatus` from `~/services/shows-service`
  - `PerformerProfile` from `~/services/performer-service`
  - `PerformerContactSummary` from `~/services/contact-log-service`
  - `DEFAULT_PERFORMANCE_TIME`, `normalizePerformanceTime` from `../utils/performance-time`
  - `PerformerStats`, `StatsBookingRow`, `computePerformerStatsMap`, `toUiBookingStatus`, `cycleDbBookingStatus` from `../utils/performer-stats`
  - `PerformerTypeahead`, `PerformerTypeaheadSelection` from `./performer-typeahead`
- Produces:
  - `export interface LineupSlotCellProps`:
    - `slotPerformersEntry: ShowInstancePerformer | null` (`null` = empty padded or `+ Add performer` cell)
    - `isAddPrompt?: boolean` (`true` for the first empty slot in a column showing `+ Add performer`; `false` for blank alignment padding cells, which still open `PerformerTypeahead` when clicked)
    - `slotIndex: number`
    - `canReorder: boolean`
    - `performersCatalog: PerformerProfile[]`
    - `statsMap: Map<string, PerformerStats>`
    - `activePerformerIdsOnDate: Set<string>`
    - `contactSummary?: PerformerContactSummary`
    - `onSelectPerformer: (selection: PerformerTypeaheadSelection) => void`
    - `onStatusChange: (nextStatus: 'pending' | 'confirmed' | 'dropped') => void`
    - `onTimeChange: (normalizedTime: string) => void`
    - `onRemove: () => void`
    - `onMoveUp?: () => void`
    - `onMoveDown?: () => void`
    - `onLogConfirmationContact?: () => void`
    - `draggableProps?: { draggable: boolean; onDragStart: React.DragEventHandler; onDragOver: React.DragEventHandler; onDragLeave: React.DragEventHandler; onDrop: React.DragEventHandler; onDragEnd: React.DragEventHandler; isDragOver?: boolean; isDragging?: boolean }`
  - `export function LineupSlotCell(props: LineupSlotCellProps): React.JSX.Element`
  - `export interface PerformerStatsDrawerProps`:
    - `show: boolean`
    - `onHide: () => void`
    - `performers: PerformerProfile[]`
    - `bookingHistory: StatsBookingRow[]`
    - `currentShowId: string`
    - `currentShowTitle: string`
  - `export function PerformerStatsDrawer(props: PerformerStatsDrawerProps): React.JSX.Element`

- [ ] **Step 1: Write failing tests in `lineup-slot-cell.test.tsx` and `performer-stats-drawer.test.tsx`**

In `lineup-slot-cell.test.tsx`:
1. Renders Option B status-stripe classes (`slot-stripe-confirmed`, `slot-stripe-unconfirmed`, `slot-stripe-dropped`), crosses out stage name and shows dimmed `0m` pill when status is `'dropped'`, and shows `{bookedCount}×` plus `{dropCount}` warning badge (`data-testid="drop-warning-badge"`) only when `dropCount > 0`.
2. Clicking the status button (`aria-label="Booking status: ..."`) calls `onStatusChange` with cycled status (`'pending' -> 'confirmed' -> 'dropped' -> 'pending'`).
3. Clicking stage time pill opens compact input; typing `'15'` and pressing `Enter` (or blurring) calls `onTimeChange('15m')`.
4. **Review Focus #4 (invalid/empty time blur):** Clearing the stage time input to `""` or typing `"abc"` and blurring reverts display to the saved time (`'10m'`) and does NOT call `onTimeChange`.
5. Pressing `Alt+ArrowUp` / `Alt+ArrowDown` on the cell triggers `onMoveUp` / `onMoveDown`; clicking remove (`aria-label="Remove <name> from lineup"`) calls `onRemove`; clicking `+ Add performer` opens `PerformerTypeahead`.

In `performer-stats-drawer.test.tsx`:
1. Defaults to **All Org Shows** scope, listing performers with `Booked`, `Confirmed`, `Dropped`, and `Last Booked` columns, sorted by `Booked` descending by default.
2. Toggling scope to **This Show** recomputes counts using `currentShowId`.
3. Clicking column headers (`Stage Name`, `Booked`, `Dropped`, `Last Booked`) toggles sort column/direction, and typing in the search box filters performers by stage name.

- [ ] **Step 2: Run Jest on both component test files to verify they fail**

Run: `npx jest app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `LineupSlotCell` and `PerformerStatsDrawer`**

Use `react-icons/fa` (`FaGripVertical`, `FaCheck`, `FaClock`, `FaBan`, `FaExclamationTriangle`, `FaTimes`, `FaEnvelope`, `FaSort`, `FaSortUp`, `FaSortDown`)—no emoji characters. In `LineupSlotCell`, if `onLogConfirmationContact` is provided, render a subtle envelope icon button with tooltip showing last contacted date (from `contactSummary`) or `"Log confirmation sent"`.

- [ ] **Step 4: Run Jest on both component test files to verify they pass**

Run: `npx jest app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/routes/shows/manage/components/lineup-slot-cell.tsx app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx app/routes/shows/manage/components/performer-stats-drawer.tsx app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx
git commit -m "Add LineupSlotCell and PerformerStatsDrawer components"
```

---

### Task 6: `ScheduleSheet` Spreadsheet Grid Component & Styles

**Files:**
- Modify: `app/app.css`
- Create: `app/routes/shows/manage/components/schedule-sheet.tsx`
- Create: `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`

**Interfaces:**
- Consumes: `Show`, `ShowInstance`, `ShowInstancePerformer` from `~/services/shows-service`; `PerformerProfile` from `~/services/performer-service`; `PerformerContactSummary` from `~/services/contact-log-service`; `PerformerStats`, `isDroppedStatus` from `../utils/performer-stats`; `parsePerformanceTime`, `formatTotalRuntime`, `DEFAULT_PERFORMANCE_TIME` from `../utils/performance-time`; `LineupSlotCell` from `./lineup-slot-cell`; `PerformerTypeahead`, `PerformerTypeaheadSelection` from `./performer-typeahead`.
- Produces:
  - `export interface ScheduleSheetProps`:
    - `currentShow: Show`
    - `allShows: Show[]`
    - `instances: ShowInstance[]`
    - `instancePerformers: Record<string, ShowInstancePerformer[]>` (all rows for each instance, including `'dropped'` and `performance_role === 'backup'`)
    - `performersCatalog: PerformerProfile[]`
    - `statsMap: Map<string, PerformerStats>`
    - `contactSummaries: Record<string, PerformerContactSummary[]>`
    - `saveState: 'idle' | 'saving' | 'saved' | 'error'`
    - `onSwitchShow: (showId: string) => void`
    - `onOpenCreateShow: () => void`
    - `onOpenCreateInstance: () => void`
    - `onDeleteInstance: (instanceId: string) => void`
    - `onOpenStatsDrawer: () => void`
    - `onSelectSlotPerformer: (instanceId: string, existingSlot: ShowInstancePerformer | null, targetPosition: number, selection: PerformerTypeaheadSelection) => void`
    - `onSlotStatusChange: (instanceId: string, slotId: string, nextStatus: 'pending' | 'confirmed' | 'dropped') => void`
    - `onSlotTimeChange: (instanceId: string, slotId: string, normalizedTime: string) => void`
    - `onRemoveSlot: (instanceId: string, slotId: string) => void`
    - `onReorderSlots: (instanceId: string, orderedActiveAndDroppedIds: string[]) => void`
    - `onAddBackup: (instanceId: string, selection: PerformerTypeaheadSelection) => void`
    - `onPromoteBackup: (instanceId: string, backupSlotId: string) => void`
    - `onLogConfirmationContact: (instanceId: string, performerId: string) => void`
  - `export function ScheduleSheet(props: ScheduleSheetProps): React.JSX.Element`

- [ ] **Step 1: Write failing tests in `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`**

Test cases:
1. Renders show columns side by side ordered as passed, aligns slot rows `1..maxVisibleSlots` plus one trailing `+ Add performer` row across columns of unequal lengths (e.g., Jan has 3 performers, Feb has 1 performer → 4 slot rows rendered in both columns so `Σ` aligns on the same `<tr>`).
2. **Review Focus #3 (dropped and backup runtime/count exclusion):** On a date with 2 confirmed (`10m`, `15m`), 1 unconfirmed (`10m`), 1 dropped (`15m`), and 1 backup (`10m`), the `Σ` summary cell displays `3 active (1 drop) · 35m`—never counting the dropped or backup entries' minutes or active spot counts.
3. Toggling `Show Dropped Inline` off hides dropped rows from the numbered slot rows (compacting visible slots upward) while still showing `(1 drop)` in the `Σ` summary cell.
4. Dragging slot index `0` onto slot index `2` within `instance-1` (and NOT across different instances) calls `onReorderSlots('instance-1', [id1, id2, id0])`.
5. Expanding/interacting with the `Backups` section below `Σ` renders existing `performance_role === 'backup'` entries and calls `onPromoteBackup` when clicking promote and `onRemoveSlot` when clicking remove.
6. Toolbar controls trigger `onSwitchShow`, `onOpenCreateShow`, `onOpenCreateInstance`, and `onOpenStatsDrawer`.

- [ ] **Step 2: Run Jest to verify `schedule-sheet.test.tsx` fails**

Run: `npx jest app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`
Expected: FAIL (`../schedule-sheet` module not found).

- [ ] **Step 3: Add compact spreadsheet CSS in `app/app.css` and implement `ScheduleSheet` in `app/routes/shows/manage/components/schedule-sheet.tsx`**

In `app/app.css`, add scoped `.schedule-sheet-*` styles:
- Horizontal scroll container (`overflow-x: auto`), `border-collapse: separate; border-spacing: 0`, sticky left `#` column (`position: sticky; left: 0; z-index: 2`), sticky header row (`position: sticky; top: 0; z-index: 3`), date column `min-width: 220px`, cell height `31px`, compact `12.5px` typography, and Option B `.slot-stripe-confirmed` (`border-left: 4px solid #16a34a`), `.slot-stripe-unconfirmed` (`border-left: 4px solid #f59e0b; background: #fffbeb`), `.slot-stripe-dropped` (`border-left: 4px solid #dc2626; background: #fef2f2; color: #991b1b`).

In `schedule-sheet.tsx`:
- Partition each instance's `instancePerformers[id]` into `backups` (`p.performance_role === 'backup'`) and `lineup` (`p.performance_role !== 'backup'`, sorted by `position` asc).
- When `showDroppedInline` is `false`, `visibleLineup` filters out `isDroppedStatus(p.booking_status)`; when reordering while `showDroppedInline` is `false`, preserve relative positions of hidden dropped items by splicing only visible items and re-indexing the combined lineup.
- When `instances.length === 0`, render a clean empty-state prompt inside the sheet frame with a `+ Add First Show Date` button calling `onOpenCreateInstance`.

- [ ] **Step 4: Run Jest to verify `schedule-sheet.test.tsx` passes**

Run: `npx jest app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/app.css app/routes/shows/manage/components/schedule-sheet.tsx app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx
git commit -m "Add ScheduleSheet spreadsheet grid component and compact styles"
```

---

### Task 7: Wire `ManageShow` to `ScheduleSheet` with Optimistic Sync & Retire Old Card Components

**Files:**
- Modify: `app/routes/shows/manage/manage-shows.tsx`
- Modify: `app/routes/shows/manage/__tests__/manage-shows.test.tsx`
- Modify: `app/routes/shows/manage/__tests__/manage-shows-performer-integration.test.tsx`
- Modify: `app/routes/shows/manage/__tests__/manage-shows-user-event.test.tsx`
- Delete: `app/routes/shows/manage/components/show-instance-card.tsx`
- Delete: `app/routes/shows/manage/components/__tests__/show-instance-card.test.tsx`
- Delete: `app/routes/shows/manage/components/editable-list.tsx`
- Delete: `app/routes/shows/manage/components/__tests__/editable-list.test.tsx`
- Delete: `app/routes/shows/manage/components/performer-status-badge.tsx`
- Delete: `app/routes/shows/manage/components/__tests__/performer-status-badge.test.tsx`

**Interfaces:**
- Consumes: `showsService`, `performerService`, `contactLogService`, `useOrg` from `~/contexts/org-context`, `ScheduleSheet`, `PerformerStatsDrawer`, `computePerformerStatsMap`, `DEFAULT_PERFORMANCE_TIME`.
- Produces: Updated default export `ManageShow` in `app/routes/shows/manage/manage-shows.tsx`.

- [ ] **Step 1: Write failing tests in `manage-shows.test.tsx`, `manage-shows-performer-integration.test.tsx`, and `manage-shows-user-event.test.tsx`**

Update the route test suites for the spreadsheet workflow (no manual Save/Discard buttons):
1. Loads `getShows(activeOrg?.id)`, `getShowInstancesWithPerformers(showId)`, `getOrgBookingHistory(activeOrg?.id)`, and `performerService.listAllPerformers()` in parallel and renders `ScheduleSheet` with show switcher, date columns, and `PerformerStatsDrawer`.
2. Selecting an existing performer or typing a new performer (`findOrCreatePerformerByName`) in `+ Add performer` optimistically renders the slot with `DEFAULT_PERFORMANCE_TIME` (`'10m'`) and `'pending'` status, persists via `addPerformerToShowInstance`, and updates `bookingHistory` + `performersCatalog` so stats badges increment immediately.
3. **Review Focus #2 (`UNIQUE(show_instance_id, performer_id)` collision on Dropped/Backup):** Selecting a performer in an active slot when that performer already has a `'dropped'` or `performance_role === 'backup'` row on the same `instanceId` calls `updateShowInstancePerformer(existingRow.id, { booking_status: 'pending', performance_role: null, position: targetPosition, performance_time: existingRow.performance_time || '10m' })` instead of `addPerformerToShowInstance`.
4. **Review Focus #5 (optimistic rollback on failure):** When `updatePerformerBookingStatus`, `addPerformerToShowInstance`, `removePerformerFromShowInstance`, or `reorderShowInstancePerformers` returns `{ error: { message: 'RLS error' } }` or rejects, `ManageShow` restores `instancePerformers` and `bookingHistory` to the pre-mutation snapshot and renders `<Alert data-testid="error-alert">`.
5. Creating a new show date via the `+ Add Show Date` modal and creating/switching shows via the toolbar `Show Switcher` / `+ New Show` modal navigate and refresh cleanly.

- [ ] **Step 2: Run Jest on the `manage` route tests to verify they fail**

Run: `npx jest app/routes/shows/manage/__tests__/`
Expected: FAIL (`ManageShow` still calls old `getShowInstances` + `ShowInstanceCard` with manual Save/Discard).

- [ ] **Step 3: Implement optimistic `ManageShow` in `app/routes/shows/manage/manage-shows.tsx` and delete retired card components**

In `app/routes/shows/manage/manage-shows.tsx`:
- Wrap each mutation in an `applyOptimisticMutation(mutateLocal, persistAsync)` helper that snapshots `{ instancePerformers, bookingHistory }`, sets `saveState = 'saving'`, applies `mutateLocal()`, awaits `persistAsync()`, sets `saveState = 'saved'` on success, or restores the snapshot + sets `saveState = 'error'` + `setError(message)` on failure.
- Implement collision-safe slot selection: check `instancePerformers[instanceId]` for an existing row matching `performer.id` (when replacing an existing slot `existingSlot` with a different performer who also has a dropped/backup row on that date, delete `existingSlot.id` first, then update the matched row into `targetPosition`).
- Delete the retired files (`show-instance-card.tsx`, `editable-list.tsx`, `performer-status-badge.tsx`, and their 3 `__tests__` files).

- [ ] **Step 4: Run full verification suite (unit tests with coverage, lint, typecheck, and static Pages build)**

Run: `npm run test:ci && npm run lint && npm run typecheck && npm run build:pages`
Expected: All test suites PASS with >= 80% global coverage, 0 ESLint errors, 0 TypeScript errors, and `build/client/404.html` generated cleanly.

- [ ] **Step 5: Commit**

```bash
git add -A app/routes/shows/manage/
git commit -m "Replace show instance cards with optimistic ScheduleSheet planner"
```
