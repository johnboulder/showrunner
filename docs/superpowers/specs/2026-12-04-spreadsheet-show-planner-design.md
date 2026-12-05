# Spreadsheet Show Planner Redesign — Design Specification

**Date:** 2026-12-04  
**Status:** Draft (Pending User Approval)

---

## 1. Intent and the Why

Showrunner currently manages show dates (`show_instances`) as wrapping 3-per-row Bootstrap cards (`app/routes/shows/manage/manage-shows.tsx`, `app/routes/shows/manage/components/show-instance-card.tsx`), each requiring separate edit interactions and manual "Save Changes / Discard Changes" clicks. In practice, booking a recurring live/comedy show works best when planned like a compact spreadsheet—where show dates sit side by side as aligned columns so a producer can compare lineups across dates at a glance—while still offering capabilities a static spreadsheet cannot cleanly provide:

- Adding, removing, and drag-reordering performers per date without breaking column alignment.
- Tracking stage time per performer with live runtime totals.
- Autocompleting performer names from recorded profiles while immediately surfacing how often each performer has been booked or dropped.
- Recording drops (`Dropped`) without losing historical drop data when filling or viewing the lineup.
- Running for \$0 on GitHub Pages with authentication temporarily turned off while iterating on the UI, backed by the existing Supabase database so auth/OIDC/OAuth2 can be turned back on later.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Spreadsheet-style side-by-side comparison:** Render a show's scheduled dates (`show_instances`) as horizontally scrollable, compact columns with uniform-height slot rows (`#1, #2, #3…`) and horizontally aligned summary (`Σ`) and `Backups` rows.
- **Fast inline lineup editing:** Add performers, remove mistaken entries, drag-and-drop (plus keyboard fallback) to reorder performers within a show date, edit per-performer stage times, and toggle booking status (`Unconfirmed`, `Confirmed`, `Dropped`) with immediate optimistic persistence (no manual Save/Discard buttons).
- **Performer autocomplete & auto-recording:** Provide typeahead suggestions from `performer_profiles` as the user types in a slot, creating a new `performer_profiles` record automatically when a new name is committed.
- **Booking & drop visibility:** Surface performer booking frequency and drop count inline inside cells (micro-badges), inside typeahead suggestions while booking, and in a dedicated sortable `Roster & Stats` drawer.
- **Zero-cost static hosting on GitHub Pages:** Switch React Router 7 to SPA mode (`ssr: false`) and provide a GitHub Actions workflow to deploy static assets to GitHub Pages.
- **Temporary Auth-Off Mode on Supabase:** Bypass login/role/org UI gates via configuration (`VITE_DISABLE_AUTH=true`) and provide a reversible Supabase SQL migration permitting unauthenticated (`anon`) CRUD on show-planning tables, plus a companion SQL script to restore strict RLS when auth is re-enabled.

### Non-Goals
- Redesigning performer-facing views (`/shows/performing`), user admin (`/admin/users`), invite flows, or organization member management—those stay dormant/unchanged while auth is off.
- Building a custom backend/BFF or GraphQL layer in this iteration.
- Real-time multi-user collaborative cursor presence inside cells.
- Dragging a performer horizontally *between* different show dates (reordering is within a show date's lineup; cross-date moves are out of scope for v1).

### Anti-Goals (Failure Modes Even If Functional)
- **Card bloat:** Tall padded rows, multi-line cells, or per-column Save buttons that prevent seeing multiple show dates and 8–10 lineup slots on a single laptop screen.
- **Destructive auth removal:** Deleting `SupabaseAuthContext`, `RoleContext`, `OrgContext`, or irreversible RLS rules instead of gating them cleanly so auth can be turned back on later.
- **Stats counter drift:** Relying on manually incremented counter columns that drift out of sync when slots are deleted, restored, or edited.

---

## 3. Constraints

1. **Static Hosting (GitHub Pages):** No Node SSR runtime in production (`ssr: false` in `react-router.config.ts`). Must support subpath hosting (e.g., `/<repo-name>/`) and SPA client-side routing fallback (`404.html`).
2. **Existing Supabase Database Schema:**
   - Must work against existing `shows`, `show_instances`, `show_instance_performers`, and `performer_profiles` tables.
   - `show_instance_performers` enforces `UNIQUE(show_instance_id, performer_id)`. Duplicate active bookings on the same date must be prevented cleanly, and promoting a backup or restoring a dropped performer on the same date must update the existing row rather than inserting a duplicate.
   - `shows.created_by`, `shows.org_id`, and `show_instances.created_by` currently have `NOT NULL` constraints and `auth.uid()` RLS policies (`supabase/migrations/20260320020000_migrate_producers_to_orgs.sql`), which must be relaxed reversibly for `anon` access while auth is disabled.
3. **Project Conventions (`CLAUDE.md`):**
   - Kebab-case file names, PascalCase component/class names, no barrel `index.ts` files.
   - `react-icons` only (no raw emoji characters in UI components).
   - Bootstrap 5 / React Bootstrap + custom compact stylesheet rules.
   - Co-located Jest + React Testing Library unit tests in `__tests__/` directories.

---

## 4. Approaches Considered

### Approach 1: Purpose-Built React Sheet + Optimistic Cell Sync + Live-Computed Stats *(Chosen)*
Build focused spreadsheet components (`schedule-sheet.tsx`, `lineup-slot-cell.tsx`, `performer-typeahead.tsx`, `performer-stats-drawer.tsx`) using a sticky HTML/CSS table/grid and per-column drag-and-drop. Batch-load instances, lineup rows, and `performer_profiles` in 2–3 queries on load; apply optimistic UI updates per cell action and persist directly to `show_instance_performers`; compute booking and drop stats in memory from `show_instance_performers`.
- **Pros:** Exact fit for transposed "columns = show dates" layout and Option B cell visuals; tiny static bundle; zero stats drift; eliminates the existing `N+1` fetch loop in `manage-shows.tsx`.
- **Cons:** Requires building ~4–5 focused spreadsheet interaction components directly.

### Approach 2: Third-Party Data-Grid Library (`react-data-grid` / AG Grid)
Map each `show_instance` dynamically to a grid column definition and each slot position to a row record, with custom cell renderers and editors.
- **Pros:** Built-in arrow-key grid navigation and column resizing.
- **Cons:** Data grids assume rows—not columns—are independent entities, making vertical drag-reordering *within a single column* unnatural; custom editors for typeahead + times + status stripes replace most built-in grid features while adding substantial bundle weight.

### Approach 3: Custom React Sheet + Postgres Triggers/Views for Stats & Reordering
Use the custom React grid from Approach 1, plus Postgres triggers on `show_instance_performers` to maintain `performer_profiles.total_bookings` / `cancelled_bookings` counters and RPCs for reordering.
- **Pros:** Scales to tens of thousands of bookings without client aggregation.
- **Cons:** Couples UI iteration to database triggers/RPCs right now and makes scoping stats ("This Show" vs. "All Shows") rigid for data volumes that are only a few kilobytes in memory.

**Decision:** **Approach 1** was selected by the user.

---

## 5. Design Details

### 5.1 User Decisions (Locked In)
1. **Aligned Per-Date Slots:** Each show date (`ShowInstance`) is a vertical column. Rows align horizontally across all dates by slot `#1, #2, #3…` using fixed row heights (`~30–32px`), padded with empty cells on shorter dates up to the tallest column's visible lineup length so summary rows below stay aligned.
2. **Option B Visual Direction (Clean Status-Stripe Grid + In-Place Drops + Micro-Badges):**
   - Left vertical color stripe per populated cell:
     - **Confirmed** (`booking_status = 'confirmed'`): Green stripe (`#16a34a`).
     - **Unconfirmed** (`booking_status = 'pending'`): Amber stripe (`#f59e0b`) + subtle warm tint.
     - **Dropped** (`booking_status = 'dropped'`, also normalizing legacy `'cancelled'` / `'declined'`): Red stripe (`#dc2626`), subtle red tint, strikethrough performer name, dimmed `0m` effective time (excluded from active runtime sum).
   - Always-visible compact stat micro-badges inside populated cells: `{bookedCount}×` (non-dropped, non-backup bookings) and, when `dropCount > 0`, a warning badge `{dropCount}` with a warning icon from `react-icons`.
   - `Show Dropped Inline` toggle in the sheet toolbar (on by default): when on, dropped slots remain visible in-place at their lineup position (contributing `0m` to runtime); when off, dropped entries are hidden from slot rows (while still counted in the `Σ` summary and performer stats) and active slots compact upward.
   - `Roster & Stats` toolbar button opening a sortable performer stats view, plus inline booking/drop stats inside the typeahead dropdown.
3. **Keep Supabase Database with Auth Temporarily Turned Off:** Persist directly to the user's Supabase project with login/OIDC/OAuth2 disabled until UI iteration is complete.

### 5.2 Builder Proposals / Calls (Included by Default)
1. **[Builder Call] Direct Entry into the Sheet When Auth Is Off:**
   - When `VITE_DISABLE_AUTH=true`, visiting `/` or `/shows` loads the most recently updated (or first) show's spreadsheet view directly, with a compact **Show Switcher** dropdown + `+ New Show` button in the top bar (and an inline "Create Your First Show" prompt if zero shows exist). The `/shows/:showId/manage` route also renders this same spreadsheet view.
   - `NavBar` simplifies in auth-off mode to show the brand/show navigation without Sign In, Role Badge, Role Demo, Admin links, or Org Switcher.
2. **[Builder Call] Immediate Optimistic Auto-Save (No Save/Discard Buttons):**
   - Adding/selecting a performer, changing status, editing stage time (on blur/Enter), reordering slots, or deleting a slot updates local React state immediately and writes asynchronously to Supabase, showing a subtle non-blocking saving/saved/error indicator in the sheet toolbar and rolling back on hard failure.
3. **[Builder Call] Cell Interaction Mechanics:**
   - **Status control:** Clicking the status indicator/stripe cycles `Unconfirmed → Confirmed → Dropped` (and is also accessible via keyboard/popover menu for direct selection).
   - **Performer name & typeahead:** Clicking an empty `+ Add performer` cell or an existing performer's name opens `PerformerTypeahead` inline. Suggestions match `stage_name` case-insensitively, sorted by prefix match then booking frequency, showing `Booked N× · M drops · Last: MM/DD/YYYY` (plus `+ Add "<typed>"` when no exact match exists). Selecting a different performer on an existing slot updates `performer_id` on that `show_instance_performers` row; clearing/clicking hover `×` deletes the `show_instance_performers` row (distinct from `Dropped`, which preserves drop history).
   - **Stage time pill:** Clicking the compact time pill (default `10m` for new entries; existing saved values like `8m` or `15m` preserved) opens a small inline input accepting either bare minutes (`10` → normalized to `10m`), `{n}m`, or `{n}h` (extending `parsePerformanceTime` in `app/routes/shows/manage/utils/performance-time.ts`).
   - **Reordering:** Drag handle (`FaGripVertical`) reorders slots within the same show date column via HTML5 drag-and-drop (plus keyboard `Alt+ArrowUp` / `Alt+ArrowDown` or compact move actions for accessibility) and persists updated `position` integers (`0..n-1`) for that column.
4. **[Builder Call] Collapsible `Backups` Section Below `Σ`:**
   - Stored in `show_instance_performers` using `performance_role = 'backup'` (requiring zero new tables).
   - Rendered in a collapsible section underneath the aligned `Σ` summary row so producers have a home for "in case someone drops" comics (matching row 13 of the reference Google Sheet), with a one-click **Promote to Lineup** action (`performance_role = null`, `booking_status = 'pending'`, appended to active lineup positions) and a remove (`×`) action.
5. **[Builder Call] Handling `UNIQUE(show_instance_id, performer_id)` Collisions:**
   - If a user types/selects a performer in an active slot who is already in **Backups** or **Dropped** on that *same* show date, the app updates that existing `show_instance_performers` row into the target active slot (`performance_role = null`, `booking_status = 'pending'`, target `position`) instead of failing with a unique-constraint error.
   - If the performer is already in another *active* slot on that same show date, the typeahead marks them `"Already on this date"` (disabled) to prevent accidental double-booking on one show.
6. **[Builder Call] Performer Stats Computation & Scope:**
   - Batch-fetch a lightweight projection of all `show_instance_performers` rows (`id, show_instance_id, performer_id, booking_status, performance_role, show_instances(id, show_id, show_date)`) alongside `performer_profiles`.
   - For each performer:
     - `bookedCount`: rows where `performance_role !== 'backup'` and `booking_status` is in `('confirmed', 'pending', 'completed')`.
     - `confirmedCount`: rows where `performance_role !== 'backup'` and `booking_status` is in `('confirmed', 'completed')`.
     - `dropCount`: rows where `performance_role !== 'backup'` and `booking_status` is in `('dropped', 'cancelled', 'declined')`.
     - `lastBookedDate`: max `show_date` among non-backup, non-dropped rows.
   - The `Roster & Stats` drawer includes search, sort by `Stage Name`, `Booked`, `Dropped`, or `Last Booked`, and a scope toggle between **All Shows** (default) and **This Show**.
7. **[Builder Call] Reversible Auth-Off Implementation Details:**
   - `app/config/auth-mode.ts` exports `isAuthDisabled()` reading `VITE_DISABLE_AUTH === 'true'` (defaulting to `false` when unset so existing auth unit tests pass unchanged; set to `'true'` in `.env.development`, `.env.example`, and `.github/workflows/deploy-pages.yml`).
   - Reversible migration `supabase/migrations/20261204000000_temp_disable_auth_for_ui_dev.sql` (mirrored in `sql/17_temp_disable_auth_for_ui_dev.sql`):
     - `ALTER TABLE public.shows ALTER COLUMN created_by DROP NOT NULL;`
     - `ALTER TABLE public.shows ALTER COLUMN org_id DROP NOT NULL;`
     - `ALTER TABLE public.show_instances ALTER COLUMN created_by DROP NOT NULL;`
     - `GRANT SELECT, INSERT, UPDATE, DELETE ON public.shows, public.show_instances, public.show_instance_performers, public.performer_profiles TO anon;`
     - Explicit temporary policies prefixed `temp_anon_` (`FOR ALL TO anon USING (true) WITH CHECK (true)`) on those four tables.
   - Companion manual restore script `sql/18_reenable_auth_rls.sql` drops the `temp_anon_` policies and revokes `anon` table grants when the user turns Supabase auth back on.
   - `showsService.createShow` and `showsService.createShowInstance` allow `user` to be `null` when `isAuthDisabled()` is true (`created_by: user?.id ?? null`, `org_id: showData.org_id ?? null`).
8. **[Builder Call] Static Build & GitHub Pages Workflow:**
   - `react-router.config.ts`: `ssr: false` and `basename: process.env.VITE_BASE_PATH || '/'` (matched by Vite `base: process.env.VITE_BASE_PATH || '/'` in `vite.config.ts`).
   - Post-build step copies `build/client/index.html` → `build/client/404.html` so refreshing deep routes on GitHub Pages resolves the SPA.
   - New `.github/workflows/deploy-pages.yml` builds and deploys `build/client` to GitHub Pages on pushes to `main` (or `workflow_dispatch`) using repo variables/secrets `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DISABLE_AUTH=true`, and `VITE_BASE_PATH=/${{ github.event.repository.name }}/`.
   - Add `.superpowers/` to `.gitignore`.

---

## 6. Component & Service Structure

- `app/config/auth-mode.ts` — `isAuthDisabled()` helper.
- `app/services/shows-service.ts` — Add batch queries (`getShowInstancesWithPerformers(showId)` and `getAllBookingHistory(orgId?)`), batch position update helper (`reorderShowInstancePerformers`), `'dropped'` status support in `BookingStatus`, and auth-optional `createShow` / `createShowInstance` when `isAuthDisabled()` is true.
- `app/services/performer-service.ts` — Add `getAllPerformers()` for fast client-side typeahead & stats joins, and ensure `findOrCreatePerformerByName` works cleanly when unauthenticated (`userId = null`).
- `app/routes/shows/manage/utils/performance-time.ts` — Support bare integer inputs (`"10"` → `10` minutes, normalized via `normalizePerformanceTime("10") -> "10m"`).
- `app/routes/shows/manage/utils/performer-stats.ts` — Pure functions computing `PerformerStats` (`bookedCount`, `confirmedCount`, `dropCount`, `lastBookedDate`) from booking history rows.
- `app/routes/shows/manage/components/schedule-sheet.tsx` — Main horizontally scrollable sticky spreadsheet table, toolbar (`Show Switcher`, `Show Dropped Inline`, `Roster & Stats`, `+ Add Show Date`, inline date header edit/delete), aligned slot rows, `Σ` summary row, and collapsible `Backups` section.
- `app/routes/shows/manage/components/lineup-slot-cell.tsx` — Compact Option B cell (left status stripe, drag handle, inline name/typeahead trigger, micro-badges, stage time pill, remove `×`).
- `app/routes/shows/manage/components/performer-typeahead.tsx` — Keyboard-navigable autocomplete input/dropdown displaying performer stats and `+ Add new performer`.
- `app/routes/shows/manage/components/performer-stats-drawer.tsx` — Offcanvas drawer listing all performers with search, sorting, and `All Shows / This Show` scope toggle.

---

## 7. What's Left to the Builder

- Exact CSS spacing/colors/typography tokens (keeping row height compact around `30–32px`, sticky left `#` column + sticky date header row so large schedules scroll smoothly both horizontally and vertically).
- Debounce timing and optimistic rollback state management details in `manage-shows.tsx` / custom hook.
- Exact Bootstrap `Offcanvas` / `Modal` / `Overlay` primitives used for "+ Add Show Date", "+ New Show", status quick-menu, and `PerformerStatsDrawer`.
- Updating existing tests in `app/routes/shows/manage/__tests__/` to cover the new spreadsheet UI while keeping existing auth/service test suites green.
