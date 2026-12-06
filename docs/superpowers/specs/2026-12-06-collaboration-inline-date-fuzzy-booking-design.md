# Showrunner Collaboration, Inline Date Entry, Fuzzy Performer Matching & Booking Messages — Design Specification

**Date:** 2026-12-06  
**Status:** Draft (Automated Feature Factory)

---

## 1. Intent and the Why

Showrunner's show management workflow (`/shows/producing` and `/shows/:showId/manage`) currently treats every show as uniformly accessible to all members of an organization, requires a multi-field modal to add or duplicate show dates, auto-creates duplicate performer profiles on minor typos, lacks catalog edit/delete controls for external performers, clutters lineup cells with booking counts, and only supports group-chat message templates without per-performer booking messages.

This specification addresses eight related improvements for day-to-day multi-producer show production:

1. **Show Sharing & Per-Show Permissions:** Producers need to share individual shows with other producers (in their organization or by email) with explicit role-based access (`admin`, `editor`, `viewer`) enforced in both the UI and Postgres RLS/RPCs, rather than exposing every show to every org member with full write access.
2. **Inline New Show Date Column:** Producers often paste a date and a list of performers directly from notes or messages. A trailing "New Date" column in `ScheduleSheet` lets them type or paste a date (and optionally a multi-line performer list underneath) in one step.
3. **Duplicate a Show Date:** Recurring weekly/monthly shows reuse most of the same lineup. Duplicating a date column to the far right with immediate focus on the new date header eliminates manual re-entry.
4. **Fuzzy Performer Name Confirmation:** Typing or pasting `"Jhon Doe"` or `"Mike Smith"` when `"John Doe"` or `"Michael Smith"` already exists in `performer_profiles` silently creates duplicate profiles and fragments booking/drop stats. Prompting before creating a new profile keeps the catalog clean.
5. **Edit & Delete Performer Names and Info:** Producers need to fix stage name typos, update bio/specialties/contact/social info, and remove test or unwanted external performers from the `Roster & Stats` drawer.
6. **Remove Booking Count from Cells:** Removing the `7×` micro-stat from `LineupSlotCell` reduces visual clutter while preserving drop warnings, stage time pills, contact log buttons, and remove buttons (booking counts remain in the typeahead and `Roster & Stats` drawer).
7. **Booking Message Configuration in Show Settings:** Producers send individual booking confirmations to performers in addition to group-chat announcements. Adding `booking_message_template` on `shows` with `[Performer]`, `[Date]`, `[Show]`, `[Time]`, and `[TicketLink]` variables standardizes outreach.
8. **Copy Booking Message Button on Performer Cells:** One-click copying of the rendered booking message directly from `LineupSlotCell` with visual feedback saves copy-paste steps per performer.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Per-show access control:** Creator (`shows.created_by`) is implicit `owner`; collaborators are managed via `show_shares` (`admin`, `editor`, `viewer`) using `SECURITY DEFINER` Postgres helpers and RPCs, enforced in RLS, `shows-service.ts`, `/shows/producing`, and `/shows/:showId/manage`.
- **Inline date creation & multi-line date+performers paste:** Trailing "New Date" column in `ScheduleSheet` parses flexible date/time formats (`MM/DD/YYYY`, `YYYY-MM-DD`, `12/20/2026 8:00 PM`, etc.) and, on multi-line paste, creates the show date from line 1 and adds lines 2..N as lineup performers.
- **One-click date duplication:** Duplicate button on each date column header creates a new instance on the far right (defaulting to `+7 days` from the latest/source date, copying non-dropped lineup and backups as `pending`), and focuses the new column's inline date input.
- **Fuzzy performer matching:** Levenshtein + token/nickname similarity check when adding/pasting an unrecognized performer name, prompting `"Did you mean '<Existing>'?"` (single or batch confirmation modal) before creating a new profile.
- **Performer catalog edit & delete:** Edit stage name, bio, specialties, contact info, and social links, and delete external performers (`user_id IS NULL`) from `Roster & Stats` drawer with confirmation and `ON DELETE CASCADE` cleanup.
- **Cleaner lineup cells:** Remove `bookedCount×` from `LineupSlotCell` while keeping drop warning badge, stage time pill, contact log button, copy booking message button, and remove button.
- **Per-performer booking messages:** Add `booking_message_template` to `shows` and `ShowSettingsModal`, plus a copy-booking-message button on `LineupSlotCell` with `<FaCheck />` feedback.
- **Regression coverage:** Jest unit/component tests and Playwright E2E tests covering all eight features.

### Non-Goals
- Email delivery or automated SMS/email sending for show shares or booking messages (sharing grants immediate access to existing registered users; booking messages are copied to clipboard).
- Inviting unregistered users via show-share links (users without an account must first sign up or be invited to the org via `org_invitations`).
- Editing or deleting auth-linked performer profiles (`user_id IS NOT NULL`) belonging to other registered users from the producer drawer.
- Multi-column spreadsheet paste across multiple existing date columns simultaneously.

### Anti-Goals
- **Unenforced UI-only permissions:** Hiding buttons in React without matching Postgres RLS policies on `shows`, `show_instances`, `show_instance_performers`, `performer_contact_log`, and `show_shares`.
- **Client-side `auth.admin` or cross-schema PostgREST joins:** Querying `auth.users` directly from the client (must use `SECURITY DEFINER` RPCs as established in `20260322010000_admin_get_users_rpc.sql`).
- **Silent duplicate creation on fuzzy paste:** Bypassing fuzzy confirmation during multi-line paste, or popping up N sequential modals for N pasted lines.

---

## 3. Constraints

1. **Stack & Hosting:** React Router 7 (`ssr: false` SPA mode supported), React 19, TypeScript, Bootstrap 5 + React Bootstrap, custom CSS in `app/app.css`, Supabase (Postgres + Auth + RLS).
2. **Database & RLS (`CLAUDE.md`):**
   - Use PostgreSQL `TEXT` instead of `VARCHAR`.
   - Sequential SQL migration in `supabase/migrations/` following `20261205000000_show_settings_ticket_url_archive.sql`.
   - `show_instance_performers.performer_id` and `performer_contact_log.performer_id` already define `ON DELETE CASCADE` referencing `performer_profiles(id)`.
   - `performer_profiles` currently lacks `UPDATE`/`DELETE` RLS policies for org members on external profiles (`user_id IS NULL`), so the migration must add them.
3. **Code Conventions (`CLAUDE.md`):**
   - Kebab-case file names, PascalCase component/class names, no barrel `index.ts` files.
   - `react-icons` only (no raw emoji characters).
   - Co-located Jest tests in `__tests__/` directories; Playwright E2E tests in `e2e/`.
4. **Existing Test Contracts:**
   - `ScheduleSheet` renders `"No show dates scheduled yet"` when `instances.length === 0` (`schedule-sheet.test.tsx`).
   - `PerformerTypeahead` and `PerformerStatsDrawer` retain booking counts (`Booked N×`).

---

## 4. Approaches

### 4.1 Show Sharing & Permission Model
- **Option A — Role-based `show_shares` table (`admin`, `editor`, `viewer`) + implicit `owner` (`shows.created_by`) with derived UI capabilities (Chosen):**
  - `show_shares (id, show_id, user_id, role, invited_by, created_at, updated_at)` with `role IN ('admin', 'editor', 'viewer')`.
  - A `SECURITY DEFINER` function `get_user_show_role(user_uuid, target_show_id)` returns `'owner'` (if `shows.created_by = user_uuid` or global `'admin'`), else `show_shares.role`, else `NULL`.
  - Derived capabilities in TypeScript (`getShowPermissions(role)`):
    - `owner` / `admin`: full access (`canManageLineup`, `canManageDates`, `canEditSettings`, `canArchiveOrDelete`, `canManageShares`).
    - `editor`: `canManageLineup`, `canManageDates`, `canEditSettings`; cannot archive/delete show or manage shares.
    - `viewer`: read-only (`canView`); can copy messages/ticket links and view Roster & Stats.
  - *Pros:* Clean, auditable, trivial to enforce identically in Postgres RLS and React UI, easy for producers to understand.
  - *Cons:* Less granular than 6 independent per-user boolean columns.
- **Option B — Per-capability boolean columns on `show_shares`:**
  - *Cons:* Complex RLS policies across 4 tables (`shows`, `show_instances`, `show_instance_performers`, `performer_contact_log`) and cluttered share UI.

### 4.2 Fuzzy Performer Confirmation UX
- **Option A — Batch-capable `FuzzyMatchConfirmModal` triggered before `resolvePerformerFromSelection` / paste insertion (Chosen):**
  - Collects any unrecognized typed/pasted name with fuzzy matches into a single confirmation modal listing each ambiguous name alongside its top existing match(es), defaulting to `"Use existing"` with an option to `"Create new"`.
  - *Pros:* Works identically for single-cell typing and multi-line paste (including multi-line paste in the New Date column) without modal fatigue.
  - *Cons:* Adds one async confirmation step when a typo/near-match is detected.
- **Option B — Inline warning inside `PerformerTypeahead` dropdown only:**
  - *Cons:* Does not cover multi-line paste or `Enter`-to-create workflows where the user bypasses dropdown inspection.

### 4.3 Performer Edit & Delete Scope
- **Option A — Edit/Delete actions inside `PerformerStatsDrawer` + `PerformerEditModal` using `id`-based service methods (Chosen):**
  - Adds `updatePerformerById` and `deletePerformerById` to `performer-service.ts` (preserving `userId`-based methods for `/profile`).
  - *Pros:* Keeps producers in `/shows/:showId/manage` without navigating away; immediately updates `performersCatalog` and `instancePerformers` in memory.
  - *Cons:* Slightly widens `PerformerStatsDrawer` with an Actions column.
- **Option B — Separate `/performers` management page:**
  - *Cons:* Forces context switching away from the schedule sheet.

---

## 5. Design

### 5.1 Database Migration (`supabase/migrations/20261206000000_show_sharing_and_booking_template.sql`)

1. **Booking message template column on `shows`:**
   ```sql
   ALTER TABLE public.shows
     ADD COLUMN IF NOT EXISTS booking_message_template TEXT;
   ```
2. **`show_shares` table:**
   ```sql
   CREATE TABLE IF NOT EXISTS public.show_shares (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     show_id UUID NOT NULL REFERENCES public.shows(id) ON DELETE CASCADE,
     user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
     role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
     invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     UNIQUE (show_id, user_id)
   );

   CREATE INDEX IF NOT EXISTS idx_show_shares_user_id ON public.show_shares(user_id);
   CREATE INDEX IF NOT EXISTS idx_show_shares_show_id ON public.show_shares(show_id);
   ```
3. **`SECURITY DEFINER` permission helper & RPCs:**
   - `public.get_user_show_role(user_uuid UUID, target_show_id UUID) RETURNS TEXT`:
     - Returns `'owner'` if `EXISTS (SELECT 1 FROM public.shows WHERE id = target_show_id AND created_by = user_uuid)` or `public.get_user_role(user_uuid) = 'admin'`.
     - Otherwise returns `(SELECT role FROM public.show_shares WHERE show_id = target_show_id AND user_id = user_uuid LIMIT 1)`.
   - `public.get_shareable_org_users(target_org_id UUID)`:
     - Verifies caller is an active member of `target_org_id` (`target_org_id = ANY(public.get_user_org_ids())`).
     - Returns `(user_id UUID, email TEXT, org_role TEXT)` from `organization_members` joined with `auth.users`.
   - `public.get_show_shares_with_users(target_show_id UUID)`:
     - Verifies `public.get_user_show_role(auth.uid(), target_show_id) IS NOT NULL`.
     - Returns `(id UUID, show_id UUID, user_id UUID, email TEXT, role TEXT, created_at TIMESTAMPTZ)` from `show_shares` joined with `auth.users`.
   - `public.share_show_by_email(target_show_id UUID, target_email TEXT, target_role TEXT)`:
     - Verifies `public.get_user_show_role(auth.uid(), target_show_id) IN ('owner', 'admin')` and `target_role IN ('admin', 'editor', 'viewer')`.
     - Looks up `auth.users` by `LOWER(email) = LOWER(TRIM(target_email))`. Raises exception if not found or if target is the show's `created_by`.
     - Upserts into `public.show_shares` and returns the share record with `email`.
4. **Updated RLS Policies:**
   - **`shows`:** Drop `"Org members can view/update/delete shows"`; replace with:
     - `SELECT`: `public.get_user_show_role(auth.uid(), id) IS NOT NULL`
     - `INSERT`: `org_id = ANY(public.get_user_org_ids()) AND created_by = auth.uid()` (unchanged)
     - `UPDATE`: `public.get_user_show_role(auth.uid(), id) IN ('owner', 'admin', 'editor')`
     - `DELETE`: `public.get_user_show_role(auth.uid(), id) IN ('owner', 'admin')`
   - **`show_instances`:** Replace org-member policies with `public.get_user_show_role(auth.uid(), show_id)`:
     - `SELECT`: `IS NOT NULL`
     - `INSERT` / `UPDATE` / `DELETE`: `IN ('owner', 'admin', 'editor')` (with `created_by = auth.uid()` on `INSERT`).
   - **`show_instance_performers`:** Replace org-member policies with `public.get_user_show_role(auth.uid(), s.id)`:
     - `SELECT`: `IS NOT NULL` (keep existing `"Performers view own bookings"`).
     - `ALL` (write): `IN ('owner', 'admin', 'editor')`.
   - **`performer_contact_log`:** Replace org-member policies with `public.get_user_show_role(auth.uid(), s.id)`:
     - `SELECT`: `IS NOT NULL`
     - `INSERT`: `IN ('owner', 'admin', 'editor') AND contacted_by = auth.uid()`.
   - **`show_shares`:**
     - `SELECT`: `user_id = auth.uid() OR public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')`
     - `INSERT` / `UPDATE` / `DELETE`: `public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')`.
   - **`performer_profiles`:**
     - Add `UPDATE` policy for org members on external profiles (`user_id IS NULL OR user_id = auth.uid()`) and system admins.
     - Add `DELETE` policy for org members on external profiles (`user_id IS NULL`) and system admins.

### 5.2 Service Layer & Utilities

1. **`app/services/shows-service.ts`:**
   - Add `ShowRole = 'owner' | 'admin' | 'editor' | 'viewer'` and `ShowShare` interface (`id, show_id, user_id, email?, role, created_at`).
   - Add `ShowPermissions` helper `getShowPermissions(role: ShowRole | null)`:
     - `canView`: `role !== null`
     - `canManageLineup`: `role === 'owner' || role === 'admin' || role === 'editor'`
     - `canManageDates`: `role === 'owner' || role === 'admin' || role === 'editor'`
     - `canEditSettings`: `role === 'owner' || role === 'admin' || role === 'editor'`
     - `canArchiveOrDelete`: `role === 'owner' || role === 'admin'`
     - `canManageShares`: `role === 'owner' || role === 'admin'`
   - Add `booking_message_template?: string | null` to `Show` and `CreateShowData`.
   - Update `getShows(orgId?, options?)`:
     - When `orgId` is provided, query shows where `org_id = orgId` OR the show is shared with the current user via `show_shares` (so shared shows appear on `/shows/producing` even across orgs, while RLS still enforces visibility). Attach `user_role?: ShowRole` or provide `getUserShowRole(showId, currentUserId, shares)`.
   - Add sharing methods:
     - `getShareableOrgUsers(orgId)` -> calls `supabase.rpc('get_shareable_org_users', { target_org_id: orgId })`
     - `getShowShares(showId)` -> calls `supabase.rpc('get_show_shares_with_users', { target_show_id: showId })`
     - `shareShowByEmail(showId, email, role)` -> calls `supabase.rpc('share_show_by_email', ...)`
     - `updateShowShareRole(shareId, role)` -> updates `show_shares.role`
     - `removeShowShare(shareId)` -> deletes from `show_shares`
   - Add `duplicateShowInstance(sourceInstanceId: string, newShowDateIso: string)`:
     - Creates new `show_instances` row with `show_date: newShowDateIso`, copying `notes` (leaving `ticket_url: null`).
     - Copies non-dropped `show_instance_performers` from `sourceInstanceId` (`booking_status: 'pending'`, `payment_status: 'unpaid'`, preserving `position`, `performance_role`, `performance_time`, `set_duration_minutes`).

2. **`app/services/performer-service.ts`:**
   - Add `updatePerformerById(id: string, updates: Partial<CreatePerformerProfile> & { availabilityStatus?: ... })`: updates by `.eq('id', id)`.
   - Add `deletePerformerById(id: string)`: deletes by `.eq('id', id)`.

3. **New Utilities in `app/routes/shows/manage/utils/`:**
   - `date-parser.ts`:
     - `parseInlineShowDate(input: string): { isoDate: string; hasExplicitTime: boolean } | null`
     - Supports `YYYY-MM-DD`, `MM/DD/YYYY`, `M/D/YYYY`, `MM/DD/YY`, `Month D, YYYY`, with optional 12h/24h time (`8:00 PM`, `8pm`, `20:00`); defaults time to `20:00` local when omitted.
   - `fuzzy-match.ts`:
     - `levenshteinDistance(a: string, b: string): number`
     - `findFuzzyPerformerMatches(typedName: string, catalog: PerformerProfile[], maxResults?: number): Array<{ performer: PerformerProfile; score: number }>`
     - Matches normalized names within edit-distance thresholds (`<= 1` for length `<= 4`, `<= 2` for `5–9`, `<= 3` for `>= 10`) or shared last-name + prefix/missing-space similarity.
   - `message-template.ts`:
     - Add `DEFAULT_BOOKING_MESSAGE_TEMPLATE = 'Hey [Performer], you are booked for [Show] on [Date] ([Time]).'`
     - Add `renderBookingMessage(template, { performerName, showTitle, showDateIso, performanceTime, ticketUrl })` supporting `[Performer]`, `[Date]`, `[Show]`, `[Time]`, `[TicketLink]`.

### 5.3 UI Components & Routes

1. **`app/routes/shows/shows-producing.tsx`:**
   - Display a `"Shared"` badge on show cards where `show.created_by !== user?.id`.
   - Hide Archive and Permanent Delete buttons on cards where `!permissions.canArchiveOrDelete`.

2. **`app/routes/shows/manage/components/show-share-modal.tsx` (New):**
   - Modal opened from a `"Share"` button (`<FaShareAlt />`) in `ScheduleSheet` toolbar (visible when `permissions.canManageShares`).
   - Form to add collaborator: select/type email (with datalist/dropdown of `getShareableOrgUsers` org members) + role select (`admin`, `editor`, `viewer`) + `"Share"` button.
   - List of current collaborators with role dropdown to update role and remove (`<FaTrash />`) button.

3. **`app/routes/shows/manage/components/schedule-sheet.tsx`:**
   - Pass `permissions: ShowPermissions` prop.
   - Toolbar: conditionally render `Archive Show` (`canArchiveOrDelete`), `Share` (`canManageShares`), `Settings` (`canEditSettings`), `Add Show Date` (`canManageDates`).
   - Column headers:
     - Add Duplicate button (`<FaCopy />`) when `canManageDates`.
     - Support inline date editing on an existing column header when `editingDateInstanceId === instance.id` (auto-focused `<input>`, `Enter`/blur saves via `onUpdateInstanceDate`, `Escape` cancels).
     - Append trailing `<th className="schedule-new-date-col">` (`"New Date"` input) when `canManageDates` (and matching empty `<td>` cells in `<tbody>`).
       - `Enter` or blur parses single-line date and calls `onCreateInlineInstance(isoDate)`.
       - `onPaste` with multiple lines parses line 1 as date and lines 2..N as performer names, calling `onCreateInlineInstance(isoDate, performerLines)`.
       - When `instances.length === 0`, keep the `"No show dates scheduled yet"` empty state and also render the inline New Date input there.
   - Pass `readOnly={!permissions.canManageLineup}` and `onCopyBookingMessage` to `LineupSlotCell`.

4. **`app/routes/shows/manage/components/lineup-slot-cell.tsx`:**
   - Remove the `{bookedCount}×` `.slot-stat-micro` span.
   - Add Copy Booking Message button (`<FaCopy />` -> `<FaCheck className="text-success" />` for 2s) in `.slot-meta-group`.
   - When `readOnly` is true, disable status cycling, name editing, time editing, drag-and-drop, and remove button, while keeping Copy Booking Message enabled.

5. **`app/routes/shows/manage/components/show-settings-modal.tsx`:**
   - Add `Booking Message Template` textarea (`booking_message_template`) alongside `Group Chat Message Template`.
   - Document `[Performer]`, `[Date]`, `[Show]`, `[Time]`, `[TicketLink]` variables.

6. **`app/routes/shows/manage/components/fuzzy-match-confirm-modal.tsx` (New):**
   - React Bootstrap `<Modal>` displaying each ambiguous typed/pasted name with radio/button choice: **Use `<Existing Name>`** (default) vs **Create `<Typed Name>`**.

7. **`app/routes/shows/manage/components/performer-stats-drawer.tsx` & `performer-edit-modal.tsx` (New):**
   - Add Actions column (`Edit` `<FaEdit />` and `Delete` `<FaTrash />` for external performers when user has `canManageLineup`).
   - `PerformerEditModal`: edit `stageName`, `bio`, `specialties` (comma-separated), `contactEmail`, `contactPhone`, `socialLinks` (`instagram`, `twitter`, `tiktok`, `website`).
   - Delete confirmation warns that bookings and contact logs for that performer will be removed.

### 5.4 Error Cases
- **Invalid inline date:** Show inline validation message without clearing the user's typed text.
- **Unfound email on share:** Surface clear Postgres RPC error (`"No user found with email ..."`).
- **RLS permission denied:** `applyOptimisticMutation` rolls back optimistic UI state and displays the error alert.
- **Clipboard unavailable:** Surface `onCopyError` message as before.

---

## 6. Testing Strategy

### Unit & Component Tests (Jest + React Testing Library)
- `app/routes/shows/manage/utils/__tests__/date-parser.test.ts`: valid/invalid date formats, time parsing, default 20:00 time.
- `app/routes/shows/manage/utils/__tests__/fuzzy-match.test.ts`: Levenshtein distance, short vs long names, nickname/prefix/spacing matches, exact match exclusion.
- `app/routes/shows/manage/utils/__tests__/message-template.test.ts`: `renderBookingMessage` with all 5 variables and default template fallback.
- `app/services/__tests__/shows-service.test.ts`: `getShowPermissions`, `shareShowByEmail`, `getShowShares`, `updateShowShareRole`, `removeShowShare`, `duplicateShowInstance`.
- `app/services/__tests__/performer-service.test.ts`: `updatePerformerById`, `deletePerformerById`.
- `app/routes/shows/manage/components/__tests__/`:
  - `lineup-slot-cell.test.tsx`: verify `bookedCount×` is absent, drop badge remains, copy booking message button copies & shows check feedback, `readOnly` disables mutations.
  - `schedule-sheet.test.tsx`: New Date column single-line & multi-line paste, Duplicate button, inline date header edit, viewer read-only hiding/disabling.
  - `show-settings-modal.test.tsx`: `booking_message_template` field and variable docs.
  - `show-share-modal.test.tsx`: share by email/org user, role update, remove collaborator.
  - `performer-stats-drawer.test.tsx` & `performer-edit-modal.test.tsx`: edit performer fields, delete performer confirmation.
  - `fuzzy-match-confirm-modal.test.tsx`: choose existing vs create new.

### E2E Tests (Playwright in `e2e/`)
- `e2e/show-collaboration-ux.spec.ts` (and/or updates to `e2e/show-ux-improvements.spec.ts`):
  - Inline New Date column: type date to create column; multi-line paste date + performers.
  - Duplicate show date: duplicates lineup, focuses new header, updates date.
  - Fuzzy performer match: type near-match name -> confirm existing performer -> verify no duplicate created.
  - Edit & delete performer in `Roster & Stats` drawer.
  - Verify `bookedCount×` is not rendered in cells; configure `booking_message_template` in Show Settings and copy booking message from cell.
  - Show sharing: share show with another test user (viewer/editor), verify shared show appears on `/shows/producing` and permissions are enforced on `/shows/:showId/manage`.

---

## 7. Calls Made

- **Call: Role-based `show_shares` (`admin`, `editor`, `viewer`) + implicit `owner` (`created_by`) instead of per-capability boolean columns** — Keeps RLS policies across 4 tables clean, consistent, and auditable while deriving UI capability flags via `getShowPermissions(role)`.
- **Call: Restrict `shows` SELECT/UPDATE/DELETE to `created_by`, `show_shares`, and system `admin` (replacing blanket org-member access)** — Required so per-show permissions are genuinely enforced in Postgres RLS and unshared shows are not editable by arbitrary org members.
- **Call: Duplicate date defaults to `max(lastInstance, sourceInstance) + 7 days` and copies non-dropped lineup/backups with `booking_status: 'pending'` and `ticket_url: null`** — Guarantees the new column appears on the far right, avoids carrying over stale confirmations/drops or old ticket URLs, and immediately focuses the header for adjustment.
- **Call: Batch `FuzzyMatchConfirmModal` defaulting to "Use existing" for both single-cell and multi-line paste** — Prevents modal fatigue on multi-line pastes while protecting catalog integrity.
- **Call: Restrict producer `UPDATE`/`DELETE` RLS on `performer_profiles` to external profiles (`user_id IS NULL`)** — Lets producers freely rename, edit, and delete catalog/test performers without allowing them to alter another registered user's personal profile.
- **Call: Keep `"No show dates scheduled yet"` empty state when `instances.length === 0` while also exposing the inline New Date input** — Preserves existing unit test contracts while supporting immediate inline date entry on empty shows.
