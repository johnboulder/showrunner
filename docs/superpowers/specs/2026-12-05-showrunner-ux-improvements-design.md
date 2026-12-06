# Showrunner UX & Show Management Improvements — Design Specification

**Date:** 2026-12-05  
**Status:** Draft (Automated Feature Factory)

---

## 1. Intent and the Why

Showrunner's spreadsheet-style show planner (`/shows/:showId/manage`) and show management flow have six high-friction UX gaps in day-to-day show production:

1. **Multi-line paste in lineup cells:** Producers often maintain performer lists in notes apps, messages, or spreadsheets. Pasting a newline-separated list into a lineup cell currently collapses into a single string inside `<input type="text">`, forcing manual entry one performer at a time.
2. **Show settings (default performer time & group chat message template):** Stage times currently default to a hardcoded `'10m'` (`DEFAULT_PERFORMANCE_TIME`), even when a show runs 5m, 8m, or 15m sets. Additionally, producers repeatedly type the same group-chat announcement for each show date; configuring a per-show template with variables like `[Date]` and copying the rendered message from the date column header eliminates repetitive copy-pasting.
3. **Ticket links per show date:** Each `show_instance` represents a live show date with its own ticketing URL, but there is currently no field to store or one-click copy it from the schedule sheet.
4. **Show date column width:** `.schedule-sheet-table` currently uses `width: 100%; table-layout: fixed;`, which stretches 1–2 show date columns across the entire viewport instead of wrapping/fitting their content.
5. **Archive show instead of direct delete:** Both `shows-producing.tsx` and `schedule-sheet.tsx` expose a one-confirm `Delete Show` button that permanently cascades and deletes all show dates and lineups. Replacing direct deletion on active shows with **Archive** protects producers from accidental data loss while still allowing permanent deletion from an Archived Shows view.
6. **Direct landing on shows page after login:** Authenticated users currently land on `/shows` (`app/routes/shows/shows.tsx`), an intermediate 2-card hub (`Producing` / `Performing`) where `Performing` is a "Coming Soon" placeholder. Routing users directly to their shows list (`/shows/producing`) removes an unnecessary click on every login.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Multi-line paste:** Pasting newline-separated text into any lineup cell in `ScheduleSheet` splits lines and adds each non-empty line as its own performer slot in that show date column, auto-creating missing `performer_profiles` and applying the show's default performer time.
- **Per-show settings:** Persist `default_performer_time` and `message_template` on `shows`, editable from a Show Settings modal in `ManageShow`, with `[Date]`, `[Show]`, and `[TicketLink]` template variables documented in the UI and a one-click copy-message button on each show date column header.
- **Per-date ticket links:** Persist `ticket_url` on `show_instances`, editable when creating or editing a show date, with a one-click copy button on each show date column header.
- **Content-fit column widths:** Size show date columns to their content with sensible `min-width` (`170px`) and `max-width` (`280px`) bounds so columns stay compact without stretching across the whole table.
- **Safe show archival:** Replace active-show deletion with **Archive Show** (`is_archived`, `archived_at`, `archived_by` on `shows`), add an Archived Shows view on `/shows/producing` with **Restore** and **Delete Permanently** actions, and remove `Delete Show` from `ScheduleSheet`.
- **Direct post-login landing:** Redirect authenticated users from `/`, `/login`, `/auth/callback`, `/auth/reset-password`, and `/shows` directly to `/shows/producing` (or `/shows/performing` for performer-only users).
- **Regression coverage:** Unit tests (Jest + React Testing Library) and Playwright E2E tests (`npm run test:e2e`) covering all six improvements.

### Non-Goals
- Implementing the `/shows/performing` gig view (remains a placeholder reachable from the navbar dropdown).
- Multi-column (tab-separated) paste across multiple show dates at once.
- Server-side URL shortening or ticket-platform API integrations.
- Archiving individual `show_instances` (only whole `shows` are archived; deleting an individual show date remains as-is).

### Anti-Goals
- **Destructive defaults:** Leaving any active-show `Delete` button in the toolbar or active show cards.
- **Broken table layout:** Allowing a single 80-character performer name to stretch a column to 600px, or allowing 1 column to stretch to 100% viewport width.
- **Silent duplicate collisions:** Inserting duplicate `(show_instance_id, performer_id)` rows during multi-line paste and failing the entire batch.

---

## 3. Constraints

1. **Stack & Hosting:** React Router 7 (SPA mode supported, `ssr: false`), React 19, TypeScript, Bootstrap 5 + React Bootstrap, custom CSS in `app/app.css`, Supabase (Postgres + Auth + RLS).
2. **Database & RLS (`CLAUDE.md`):**
   - Use PostgreSQL `TEXT` instead of `VARCHAR`.
   - Sequential SQL migration in `supabase/migrations/` (following `20260322000000_ensure_performer_columns_and_rls.sql`).
   - `shows` and `show_instances` use org-scoped RLS policies (`org_id = ANY(public.get_user_org_ids())`). New columns on `shows` and `show_instances` automatically inherit these RLS policies.
   - `organizations` already uses `is_archived BOOLEAN DEFAULT false`, `archived_at TIMESTAMPTZ`, `archived_by UUID REFERENCES auth.users(id)` (`20260320000000_organizations.sql`); `shows` archival should follow the same column naming convention.
3. **Code Conventions (`CLAUDE.md`):**
   - Kebab-case file names, PascalCase component/class names, no barrel `index.ts` files.
   - `react-icons` only (no raw emoji characters).
   - Co-located Jest tests in `__tests__/` directories; Playwright E2E tests in `e2e/`.
4. **Unique Constraint:** `show_instance_performers` enforces `UNIQUE(show_instance_id, performer_id)`. Multi-line paste must check active/existing entries on the target date before inserting.

---

## 4. Approaches

### 4.1 Multi-Line Paste UX
- **Option A — Intercept `onPaste` on `PerformerTypeahead` input (Chosen):** When `clipboardData` contains more than 1 non-empty line, prevent default input paste, close the inline typeahead, and pass `string[]` to a batch handler in `ManageShow`.
  - *Pros:* Natural spreadsheet behavior ("click cell, Ctrl+V"); zero extra toolbar clutter.
  - *Cons:* Requires handling `onPaste` inside `PerformerTypeahead` and batching optimistic state updates.
- **Option B — Dedicated "Bulk Add" modal per column:** Add a button/modal with a `<textarea>`.
  - *Pros:* Simpler form handling.
  - *Cons:* Extra clicks; does not satisfy "pasting multiple lines into a cell".

### 4.2 Show Settings & Ticket Link Storage
- **Option A — Nullable `TEXT` columns on `shows` and `show_instances` (Chosen):**
  - `shows.default_performer_time TEXT`, `shows.message_template TEXT`
  - `show_instances.ticket_url TEXT`
  - *Pros:* Zero new tables, zero extra joins, inherits existing org-scoped RLS policies, trivial service updates in `shows-service.ts`.
- **Option B — Separate `show_settings` table or JSONB column:**
  - *Pros:* Extensible for dozens of settings.
  - *Cons:* Overkill for 2 scalar fields; requires new RLS policies and extra queries.

### 4.3 Direct Landing After Login
- **Option A — Redirect `/shows` (and auth entry points) to `/shows/producing`, role-aware for performer-only users (Chosen):**
  - `_index.tsx`, `supabase-login-page.tsx`, `auth/callback.tsx`, and `password-reset-page.tsx` route authenticated users to `/shows/producing` (or `/shows/performing` when `isPerformer && !isProducer`).
  - `/shows` (`shows.tsx`) redirects immediately to `/shows/producing` (or `/shows/performing` for performer-only users) instead of rendering the 2-card hub.
  - *Pros:* Preserves `/shows/producing` and `/shows/performing` URLs and navbar dropdowns while eliminating the intermediate hub screen from every entry path.
- **Option B — Move `ShowsProducing` to `/shows` and delete `/shows/producing`:**
  - *Cons:* Breaks existing `/shows/producing` links, navbar dropdowns, and E2E tests unnecessarily.

---

## 5. Design

### 5.1 Database Migration (`supabase/migrations/20261205000000_show_settings_ticket_url_archive.sql`)

```sql
-- Show settings: default performer time & group chat message template
ALTER TABLE public.shows
  ADD COLUMN IF NOT EXISTS default_performer_time TEXT DEFAULT '10m',
  ADD COLUMN IF NOT EXISTS message_template TEXT;

-- Show archival (matches organizations table convention)
ALTER TABLE public.shows
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES auth.users(id);

CREATE INDEX IF NOT EXISTS idx_shows_org_archived
  ON public.shows (org_id, is_archived);

-- Ticket link per show date
ALTER TABLE public.show_instances
  ADD COLUMN IF NOT EXISTS ticket_url TEXT;
```

### 5.2 Service Layer (`app/services/shows-service.ts`)
- **`Show` interface:** Add `default_performer_time?: string | null`, `message_template?: string | null`, `is_archived?: boolean`, `archived_at?: string | null`, `archived_by?: string | null`.
- **`CreateShowData` / `UpdateShowData`:** Allow updating `default_performer_time` and `message_template` via `showsService.updateShow(id, data)`.
- **`ShowInstance` & `CreateShowInstanceData`:** Add `ticket_url?: string | null`.
- **`getShows(orgId?, options?: { includeArchived?: boolean; archivedOnly?: boolean })`:**
  - Default (`!includeArchived && !archivedOnly`): `.eq('is_archived', false)` so active views only load active shows.
  - `archivedOnly: true`: `.eq('is_archived', true)`.
- **`archiveShow(id: string)`:** Authenticates user via `supabase.auth.getUser()`, updates `{ is_archived: true, archived_at: new Date().toISOString(), archived_by: user.id, updated_at: ... }`.
- **`unarchiveShow(id: string)`:** Updates `{ is_archived: false, archived_at: null, archived_by: null, updated_at: ... }`.
- **`deleteShow(id: string)`:** Retained for permanently deleting archived shows.

### 5.3 Multi-Line Paste (`performer-typeahead.tsx`, `lineup-slot-cell.tsx`, `manage-shows.tsx`)
- **`PerformerTypeahead`:**
  - Add optional prop `onMultiLinePaste?: (lines: string[]) => void`.
  - In `onPaste` on the `<input>`:
    - Read `e.clipboardData.getData('text/plain')`.
    - Split on `/\r?\n/`, trim each line, and filter out empty strings.
    - If `lines.length > 1 && onMultiLinePaste`: call `e.preventDefault()` and `onMultiLinePaste(lines)`.
- **`LineupSlotCell`:**
  - Add optional prop `onMultiLinePaste?: (lines: string[]) => void`, forward to `PerformerTypeahead`, and close editing state (`setIsEditingName(false)`) before invoking `onMultiLinePaste`.
- **`ManageShow` (`handleMultiLinePaste`):**
  - Deduplicate pasted lines (case-insensitive) within the batch and against active performers already on `instanceId`.
  - For each unique non-duplicate line:
    - Look up in `performersCatalog` (case-insensitive `stageName` match); if not found, call `performerService.findOrCreatePerformerByName(line, null)` and append to `performersCatalog`.
    - If pasted into an occupied slot (`existingSlot !== null`), replace `existingSlot` with the first valid pasted performer and append remaining performers sequentially (or insert after `existingSlot.position` and compact positions). If pasted into an empty slot, append all valid pasted performers starting at `getNextAppendPosition(currentEntries, true)`.
    - Apply `show?.default_performer_time || DEFAULT_PERFORMANCE_TIME` to each newly added slot.
    - Persist via `showsService.addPerformerToShowInstance` (and `updateShowInstancePerformer` if replacing `existingSlot`), updating `instancePerformers` and `bookingHistory` optimistically with rollback on failure.
  - If any pasted names were skipped because they were already active on that date, display a dismissible warning/info alert listing the skipped names.

### 5.4 Show Settings & Group Chat Message Template (`show-settings-modal.tsx`, `utils/message-template.ts`, `schedule-sheet.tsx`, `manage-shows.tsx`)
- **Template Utility (`app/routes/shows/manage/utils/message-template.ts`):**
  - Export `DEFAULT_MESSAGE_TEMPLATE = 'Reminder: [Show] on [Date]'`.
  - Export `formatShowDateForMessage(showDateIso: string): string` — renders a readable date & time string (e.g., `Sunday, Dec 20, 2026 at 8:00 PM` using `toLocaleDateString` + `toLocaleTimeString`).
  - Export `renderGroupChatMessage(template: string, vars: { showTitle: string; showDateIso: string; ticketUrl?: string | null }): string`:
    - Replaces `[Date]` -> `formatShowDateForMessage(vars.showDateIso)`
    - Replaces `[Show]` -> `vars.showTitle`
    - Replaces `[TicketLink]` -> `vars.ticketUrl?.trim() ?? ''`
- **Show Settings Modal (`app/routes/shows/manage/components/show-settings-modal.tsx`):**
  - Opened from a `Settings` button (`<FaCog />`) in `ScheduleSheet` toolbar.
  - Fields:
    1. **Default Performer Time** (`<Form.Control type="text" />`): prefilled with `show.default_performer_time || DEFAULT_PERFORMANCE_TIME`. Validated with `normalizePerformanceTime()`; shows inline validation error if invalid (e.g. `0m`, `abc`).
    2. **Group Chat Message Template** (`<Form.Control as="textarea" rows={4} />`): prefilled with `show.message_template ?? DEFAULT_MESSAGE_TEMPLATE`.
    3. **Variable reference help box** directly below the textarea documenting `[Date]` (date and time of the show), `[Show]` (show title), and `[TicketLink]` (ticket URL for that show date).
  - On save: calls `showsService.updateShow(show.id, { default_performer_time, message_template })`, updates `show` and `allShows` state, and closes modal.
- **Default Time Usage:**
  - In `manage-shows.tsx`, all places that assign `DEFAULT_PERFORMANCE_TIME` to newly added lineup performers, backups, or multi-line pasted performers use `show?.default_performer_time || DEFAULT_PERFORMANCE_TIME`.
- **Copy Group Chat Message Button (`schedule-sheet.tsx`):**
  - In each show date `<th>`, add an icon button (`<FaCommentDots />` or `<FaCopy />`, `aria-label="Copy group chat message for ${dateText}"`, `title="Copy group chat message"`).
  - On click: renders template with `currentShow.message_template || DEFAULT_MESSAGE_TEMPLATE`, writes to `navigator.clipboard.writeText(...)`, and shows a 2-second `<FaCheck />` copied indicator.
  - Error case: if `navigator.clipboard` is unavailable or rejects, surface an error message via `onError` / `Alert`.

### 5.5 Ticket Link for Show Dates (`manage-shows.tsx`, `schedule-sheet.tsx`, `ticket-link-modal.tsx` or inline modal)
- **Create Show Date Modal (`manage-shows.tsx`):**
  - Add optional `Ticket Link` input (`type="url"`, placeholder `"https://..."`) and pass `ticket_url: newInstanceTicketUrl.trim() || undefined` to `showsService.createShowInstance`.
- **Column Header Actions (`schedule-sheet.tsx`):**
  - Add compact ticket-link controls in each show date `<th>`:
    - When `instance.ticket_url` is present:
      - **Copy Ticket Link** button (`<FaTicketAlt />` / `<FaCopy />`, `aria-label="Copy ticket link for ${dateText}"`, `title="Copy ticket link: ${instance.ticket_url}"`) -> copies `instance.ticket_url` to clipboard with 2-second `<FaCheck />` feedback.
      - **Edit Ticket Link** button (`<FaEdit />`, `aria-label="Edit ticket link for ${dateText}"`, `title="Edit ticket link"`) -> opens Ticket Link edit modal.
    - When `instance.ticket_url` is empty:
      - **Add Ticket Link** button (`<FaTicketAlt />`, `aria-label="Add ticket link for ${dateText}"`, `title="Add ticket link"`) -> opens Ticket Link edit modal.
- **Edit Ticket Link Modal (in `manage-shows.tsx` or `schedule-sheet.tsx`):**
  - Single URL input (`type="url"`, allowing empty string to clear) + Save/Cancel.
  - Validates non-empty values as `http://` or `https://` URLs (using `new URL(...)`).
  - Calls `showsService.updateShowInstance(instanceId, { ticket_url: trimmed || null })` and updates `instances` state.

### 5.6 Show Date Column Widths (`app/app.css`)
- Update `.schedule-sheet-table`:
  - Replace `width: 100%; table-layout: fixed;` with `width: max-content; table-layout: auto;`.
- Update `.schedule-sheet-table thead th:not(.schedule-sheet-idx-col)` and `.schedule-sheet-table tbody td:not(.schedule-sheet-idx-col)`:
  - `min-width: 170px;`
  - `max-width: 280px;`
- Keep `.schedule-sheet-idx-col` fixed (`width: 38px; min-width: 38px; max-width: 38px;`).
- Keep `.slot-name-btn` with `min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` so performer names longer than `280px` truncate cleanly rather than expanding the column past `max-width`.

### 5.7 Archive Show & Delete Archived Items (`shows-producing.tsx`, `manage-shows.tsx`, `schedule-sheet.tsx`)
- **`ScheduleSheet` (`schedule-sheet.tsx`):**
  - Replace `onDeleteShow?: () => void` prop and `Delete Show` button with `onArchiveShow?: () => void` and an **Archive Show** button (`<FaArchive /> Archive Show`, `variant="outline-warning"`).
- **`ManageShow` (`manage-shows.tsx`):**
  - Replace `handleDeleteShow` with `handleArchiveShow`:
    - Confirms via `window.confirm(\`Archive "${show.title}"? You can restore or permanently delete it from Archived Shows.\`)`.
    - Calls `showsService.archiveShow(show.id)`.
    - Navigates to the next active show or `/shows/producing`.
- **`ShowsProducing` (`app/routes/shows/shows-producing.tsx`):**
  - Active show cards: replace `<FaTrash />` delete button with `<FaArchive />` archive button (`aria-label="Archive ${show.title}"`, `title="Archive ${show.title}"`).
  - Add a view toggle (`Active Shows` / `Archived Shows` tabs or `Show Archived` toggle) that loads archived shows via `showsService.getShows(activeOrg?.id, { archivedOnly: true })`.
  - Archived show cards display:
    - **Restore** button (`<FaUndo /> Restore`, calls `showsService.unarchiveShow(show.id)`).
    - **Delete** button (`<FaTrash /> Delete`, `aria-label="Delete ${show.title}"`, confirms with `window.confirm`, calls `showsService.deleteShow(show.id)`).

### 5.8 Direct Landing on Shows Page (`_index.tsx`, `supabase-login-page.tsx`, `callback.tsx`, `password-reset-page.tsx`, `shows.tsx`, `nav-bar.tsx`)
- Helper / target logic: producer & dual-role users land on `/shows/producing`; performer-only users (`isPerformer && !isProducer`) land on `/shows/performing`.
- Update:
  - `app/routes/_index.tsx`: redirect authenticated users to `/shows/producing` (or role-aware target).
  - `app/components/supabase-login-page.tsx`: redirect authenticated users to `/shows/producing` (or role-aware target).
  - `app/routes/auth/callback.tsx`: `navigate('/shows/producing')`.
  - `app/components/password-reset-page.tsx`: update `/shows` references to `/shows/producing`.
  - `app/routes/shows/shows.tsx`: replace the 2-card hub with `<Navigate to="/shows/producing" replace />` (or role-aware redirect) inside `<ProtectedRoute>`.
  - `app/components/nav-bar.tsx`: `Navbar.Brand` links to `isAuthenticated ? getShowsNavTarget(isProducer, isPerformer) : '/'`; `getShowsNavTarget` returns `/shows/producing` as default when both or neither role is set.

---

## 6. Testing Strategy

### Unit Tests (Jest + React Testing Library)
- `app/routes/shows/manage/utils/__tests__/message-template.test.ts`: Test `[Date]`, `[Show]`, `[TicketLink]` substitution, missing ticket link handling, and default template rendering.
- `app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`: Test single-line paste preserves normal input behavior; multi-line paste (`\n` and `\r\n`, blank lines filtered) calls `onMultiLinePaste` and prevents default.
- `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`: Test validation of `default_performer_time`, variable documentation rendering, and `onSave` payload.
- `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`: Test `Archive Show` button (no `Delete Show`), copy group chat message button, ticket link add/edit/copy buttons.
- `app/routes/shows/manage/__tests__/manage-shows.test.tsx`: Test `handleMultiLinePaste` (new + existing performers + duplicate skipping), `default_performer_time` applied to newly added performers, `handleArchiveShow`.
- `app/routes/shows/__tests__/shows-producing.test.tsx` & `shows.test.tsx`: Test archive button on active cards, Archived Shows tab/section with Restore + permanent Delete, and `/shows` redirect to `/shows/producing`.
- `app/services/__tests__/shows-service.test.ts`: Test `archiveShow`, `unarchiveShow`, `getShows` active vs `archivedOnly` filtering, `ticket_url` and show settings fields.
- `app/routes/__tests__/_index.test.ts`, `app/components/__tests__/supabase-login-page.test.tsx`, `app/components/__tests__/nav-bar.test.tsx`: Test direct redirect to `/shows/producing`.

### End-to-End Tests (Playwright in `e2e/`)
- Update `e2e/shows-navigation.spec.ts`:
  - Verify login lands directly on `/shows/producing` (no intermediate 2-card hub).
  - Verify `/shows` and `/` redirect directly to `/shows/producing`.
  - Verify `Shows` navbar dropdown still navigates to `/shows/performing`.
- Update & expand `e2e/show-lifecycle.spec.ts` (and/or add `e2e/show-ux-improvements.spec.ts`):
  - **Multi-line paste:** Paste 3 newline-separated performer names into a cell and verify 3 separate performer cells are created and persist after reload.
  - **Show settings & copy message:** Open Show Settings, set default performer time to `7m` and template to `Lineup for [Show] on [Date] - [TicketLink]`, save, add a new performer and verify `7m` is assigned; click Copy Message on the date header and verify clipboard contents.
  - **Ticket link:** Add a ticket link to a show date, copy it to clipboard, edit it, and verify persistence after reload.
  - **Column width:** With 1–2 show dates on a wide viewport (e.g. `1280px`), verify the column width is compact (`<= 280px`, not stretched to full table width).
  - **Archive & Delete Archived:** Archive a show from the manage toolbar (and from the show card), view Archived Shows, restore one show, and permanently delete an archived show.

---

## 7. Calls Made

- **Call: Intercept `onPaste` inside `PerformerTypeahead` when `lines.length > 1` rather than adding a separate bulk-paste modal —** Matches the "pasting multiple lines into a cell" requirement directly with zero extra UI chrome.
- **Call: Skip duplicate performers already active on the target date during multi-line paste and show a dismissible notice —** Prevents `UNIQUE(show_instance_id, performer_id)` DB errors from failing the whole paste batch.
- **Call: Store `default_performer_time` and `message_template` as nullable `TEXT` columns on `shows`, and `ticket_url` as nullable `TEXT` on `show_instances` —** Avoids extra tables/joins and inherits existing org-scoped RLS policies.
- **Call: Support `[Date]`, `[Show]`, and `[TicketLink]` template variables (with `DEFAULT_MESSAGE_TEMPLATE = 'Reminder: [Show] on [Date]'`) —** Covers the required `[Date]` variable plus the most useful show/date fields without over-complicating the template parser.
- **Call: Use a compact modal for editing a show date's `ticket_url` while keeping one-click copy in the column header —** Keeps column headers compact (supporting Requirement 4) while keeping copy one click away.
- **Call: Switch `.schedule-sheet-table` to `width: max-content; table-layout: auto;` with `min-width: 170px; max-width: 280px;` on date columns —** Ensures columns wrap content naturally without stretching across wide viewports or expanding excessively for long names.
- **Call: Follow `organizations` table archival convention (`is_archived`, `archived_at`, `archived_by`) on `shows` and expose Archived Shows as a tab/toggle on `/shows/producing` —** Consistent with existing schema conventions and keeps active show lists uncluttered.
- **Call: Redirect `/`, `/login`, `/auth/callback`, and `/shows` directly to `/shows/producing` (and `/shows/performing` for performer-only users) —** Eliminates the intermediate hub screen while preserving `/shows/producing` and `/shows/performing` routes and existing navbar links.
