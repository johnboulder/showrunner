# Collaboration, Inline Date Entry, Fuzzy Performer Matching & Booking Messages — Implementation Plan

**Spec:** [`docs/superpowers/specs/2026-12-06-collaboration-inline-date-fuzzy-booking-design.md`](../specs/2026-12-06-collaboration-inline-date-fuzzy-booking-design.md)
**Date:** 2026-12-06
**Branch:** `factory/20261206-1011-showrunner-collaboration-inline-date-ent`

---

## File Map

### Database
- `supabase/migrations/20261206000000_show_sharing_and_booking_template.sql` — Add `shows.booking_message_template`, `show_shares` table, `SECURITY DEFINER` RPCs (`get_user_show_role`, `get_shareable_org_users`, `get_show_shares_with_users`, `share_show_by_email`), per-show RLS policies on `shows`, `show_instances`, `show_instance_performers`, `performer_contact_log`, `show_shares`, and external-performer `UPDATE`/`DELETE` RLS on `performer_profiles`.

### Utilities & Tests
- `app/routes/shows/manage/utils/date-parser.ts` (New) — Flexible inline show date/time parser.
- `app/routes/shows/manage/utils/__tests__/date-parser.test.ts` (New)
- `app/routes/shows/manage/utils/fuzzy-match.ts` (New) — Levenshtein + token/nickname/spacing fuzzy performer matching.
- `app/routes/shows/manage/utils/__tests__/fuzzy-match.test.ts` (New)
- `app/routes/shows/manage/utils/message-template.ts` (Modify) — Add `DEFAULT_BOOKING_MESSAGE_TEMPLATE`, `BookingMessageVars`, `renderBookingMessage`.
- `app/routes/shows/manage/utils/__tests__/message-template.test.ts` (Modify)

### Services & Tests
- `app/services/shows-service.ts` (Modify) — `ShowRole`, `ShowShare`, `ShareableUser`, `ShowPermissions`, `getShowPermissions`, `booking_message_template` on `Show`/`CreateShowData`, shared-show aware `getShows`, sharing RPC wrappers, `duplicateShowInstance`.
- `app/services/__tests__/shows-service.test.ts` (Modify)
- `app/services/performer-service.ts` (Modify) — `updatePerformerById`, `deletePerformerById`.
- `app/services/__tests__/performer-service.test.ts` (Modify)

### UI Components & Tests
- `app/routes/shows/manage/components/lineup-slot-cell.tsx` (Modify) — Remove `{bookedCount}×`, add copy booking message button with 2s check feedback, support `readOnly`.
- `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx` (Modify)
- `app/routes/shows/manage/components/show-settings-modal.tsx` (Modify) — Add `Booking Message Template` textarea and variable docs.
- `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx` (Modify)
- `app/routes/shows/manage/components/show-share-modal.tsx` (New) — Manage show collaborators and roles.
- `app/routes/shows/manage/components/__tests__/show-share-modal.test.tsx` (New)
- `app/routes/shows/manage/components/fuzzy-match-confirm-modal.tsx` (New) — Batch/single confirmation modal for fuzzy performer matches.
- `app/routes/shows/manage/components/__tests__/fuzzy-match-confirm-modal.test.tsx` (New)
- `app/routes/shows/manage/components/performer-edit-modal.tsx` (New) — Edit external performer stage name, bio, specialties, contact, social links.
- `app/routes/shows/manage/components/__tests__/performer-edit-modal.test.tsx` (New)
- `app/routes/shows/manage/components/performer-stats-drawer.tsx` (Modify) — Add Actions column (Edit/Delete) for external performers.
- `app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx` (Modify)
- `app/routes/shows/manage/components/schedule-sheet.tsx` (Modify) — Permission-aware toolbar, Share button, trailing New Date column + empty-state inline date input, Duplicate date button, inline date header editing, copy booking message wiring.
- `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` (Modify)
- `app/app.css` (Modify) — Styles for `.schedule-new-date-col` and inline date input.

### Routes & E2E
- `app/routes/shows/manage/manage-shows.tsx` (Modify) — Role/permissions derivation, `ShowShareModal`, `FuzzyMatchConfirmModal` (typeahead + paste + inline New Date paste), `PerformerEditModal` + delete, `handleDuplicateInstance`, `handleCreateInlineInstance`, `handleUpdateInstanceDate`, `booking_message_template` save.
- `app/routes/shows/manage/__tests__/manage-shows.test.tsx` (Modify)
- `app/routes/shows/shows-producing.tsx` (Modify) — `"Shared"` badge on shared shows, hide Archive/Delete when user cannot archive/delete.
- `app/routes/shows/__tests__/shows-producing.test.tsx` (Modify)
- `e2e/show-collaboration-ux.spec.ts` (New) — End-to-end Playwright coverage for all eight features.

---

### Task 1: Database Migration for Show Sharing, Booking Template & Performer RLS

**Complexity:** `routine`
**Consumes:** Existing schema in `supabase/migrations/20260320020000_migrate_producers_to_orgs.sql`, `20260322010000_admin_get_users_rpc.sql`, and `20261205000000_show_settings_ticket_url_archive.sql`.
**Produces:** `supabase/migrations/20261206000000_show_sharing_and_booking_template.sql`.

**Steps:**
1. Create `supabase/migrations/20261206000000_show_sharing_and_booking_template.sql` with:
   - `ALTER TABLE public.shows ADD COLUMN IF NOT EXISTS booking_message_template TEXT;`
   - `CREATE TABLE IF NOT EXISTS public.show_shares` with `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `show_id UUID NOT NULL REFERENCES public.shows(id) ON DELETE CASCADE`, `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer'))`, `invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `UNIQUE (show_id, user_id)`, plus `idx_show_shares_user_id` and `idx_show_shares_show_id`.
   - `ENABLE ROW LEVEL SECURITY` on `public.show_shares`.
   - `SECURITY DEFINER` helper `public.get_user_show_role(user_uuid UUID, target_show_id UUID) RETURNS TEXT` (`SET search_path = public`):
     - Returns `'owner'` if `EXISTS (SELECT 1 FROM public.shows WHERE id = target_show_id AND created_by = user_uuid)` OR `public.get_user_role(user_uuid) = 'admin'`.
     - Otherwise returns `(SELECT role FROM public.show_shares WHERE show_id = target_show_id AND user_id = user_uuid LIMIT 1)`.
   - `SECURITY DEFINER` RPC `public.get_shareable_org_users(target_org_id UUID)` returning `TABLE (user_id UUID, email TEXT, org_role TEXT)`:
     - Checks `target_org_id = ANY(public.get_user_org_ids())`; raises `'Permission denied'` otherwise.
     - Joins `public.organization_members om` (`om.org_id = target_org_id AND om.is_active = true`) with `auth.users u ON u.id = om.user_id`.
   - `SECURITY DEFINER` RPC `public.get_show_shares_with_users(target_show_id UUID)` returning `TABLE (id UUID, show_id UUID, user_id UUID, email TEXT, role TEXT, created_at TIMESTAMPTZ)`:
     - Checks `public.get_user_show_role(auth.uid(), target_show_id) IS NOT NULL`.
     - Joins `public.show_shares ss` with `auth.users u ON u.id = ss.user_id`.
   - `SECURITY DEFINER` RPC `public.share_show_by_email(target_show_id UUID, target_email TEXT, target_role TEXT)` returning `TABLE (id UUID, show_id UUID, user_id UUID, email TEXT, role TEXT, created_at TIMESTAMPTZ)`:
     - Verifies `public.get_user_show_role(auth.uid(), target_show_id) IN ('owner', 'admin')` and `target_role IN ('admin', 'editor', 'viewer')`.
     - Looks up `auth.users` by `LOWER(email) = LOWER(TRIM(target_email))`; raises `'No user found with email ...'` if missing.
     - Rejects if target user is `shows.created_by` (`'Show creator already has owner access'`).
     - `INSERT INTO public.show_shares ... ON CONFLICT (show_id, user_id) DO UPDATE SET role = EXCLUDED.role, invited_by = auth.uid(), updated_at = NOW()`.
   - Grant `EXECUTE` on all four functions to `authenticated`.
   - Drop old org-member policies and create `get_user_show_role`-based policies:
     - `shows`: drop `"Org members can view shows"`, `"Org members can update shows"`, `"Org members can delete shows"`; keep `"Org members can insert shows"` and `"Admins can view all shows"`; add `"Show collaborators can view shows"` (`SELECT`: `public.get_user_show_role(auth.uid(), id) IS NOT NULL`), `"Show editors can update shows"` (`UPDATE`: `IN ('owner', 'admin', 'editor')`), `"Show owners and admins can delete shows"` (`DELETE`: `IN ('owner', 'admin')`).
     - `show_instances`: drop `"Org members can view/insert/update/delete show instances"`; add `SELECT` (`IS NOT NULL`), `INSERT` (`created_by = auth.uid()` AND `IN ('owner', 'admin', 'editor')`), `UPDATE` (`IN ('owner', 'admin', 'editor')`), `DELETE` (`IN ('owner', 'admin', 'editor')`).
     - `show_instance_performers`: drop `"Org members view performers"`, `"Org members manage performers"`; add `SELECT` (`IS NOT NULL`), `ALL` (`IN ('owner', 'admin', 'editor')`). Keep `"Performers view own bookings"`.
     - `performer_contact_log`: drop `"Org members can view contact logs"`, `"Org members can insert contact logs"`; add `SELECT` (`IS NOT NULL`), `INSERT` (`contacted_by = auth.uid()` AND `IN ('owner', 'admin', 'editor')`).
     - `show_shares`: add `SELECT` (`user_id = auth.uid() OR public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')`), `INSERT`/`UPDATE`/`DELETE` (`public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')`).
     - `performer_profiles`: add `"Org members can update external performer profiles"` (`UPDATE`: `(user_id IS NULL AND ARRAY_LENGTH(public.get_user_org_ids(), 1) > 0) OR user_id = auth.uid() OR public.get_user_role(auth.uid()) = 'admin'`) and `"Org members can delete external performer profiles"` (`DELETE`: `(user_id IS NULL AND ARRAY_LENGTH(public.get_user_org_ids(), 1) > 0) OR public.get_user_role(auth.uid()) = 'admin'`).
2. Verify SQL has no `VARCHAR` and all `CREATE POLICY` / `DROP POLICY` statements are idempotent.
3. Commit: `feat(db): add show_shares, booking_message_template, and per-show RLS`.

---

### Task 2: Pure Utilities — Date Parser, Fuzzy Performer Match & Booking Message Template

**Complexity:** `routine`
**Consumes:** `app/routes/shows/manage/utils/message-template.ts` and `app/services/performer-service.ts` (`PerformerProfile` type).
**Produces:**
- `app/routes/shows/manage/utils/date-parser.ts` + `__tests__/date-parser.test.ts`
- `app/routes/shows/manage/utils/fuzzy-match.ts` + `__tests__/fuzzy-match.test.ts`
- Updated `app/routes/shows/manage/utils/message-template.ts` + `__tests__/message-template.test.ts`

**Steps (TDD):**
1. Write failing tests first:
   - `date-parser.test.ts`:
     - Parses `2026-12-20` -> `hasExplicitTime: false`, local 20:00 ISO string.
     - Parses `12/20/2026` and `12/5/26` -> `hasExplicitTime: false`, local 20:00.
     - Parses `12/20/2026 8:00 PM`, `12/20/2026 7pm`, `2026-12-20 19:30`, `Dec 20, 2026 9:15 PM` -> `hasExplicitTime: true`, exact hour/minute.
     - Rejects empty string, `"not a date"`, `"13/40/2026"`, `"02/30/2026"` -> `null`.
   - `fuzzy-match.test.ts`:
     - `levenshteinDistance('kitten', 'sitting') === 3`, `levenshteinDistance('', 'abc') === 3`.
     - `findFuzzyPerformerMatches('Jhon Doe', catalog)` returns `John Doe` first.
     - `findFuzzyPerformerMatches('Mike Smith', catalog)` matches `Michael Smith` (nickname/prefix + same last name).
     - `findFuzzyPerformerMatches('JohnDoe', catalog)` matches `John Doe` (missing space).
     - `findFuzzyPerformerMatches('John Doe', catalog)` returns `[]` when exact match exists (case-insensitive).
     - Short names (`<= 4` chars) only match edit distance `<= 1` (e.g. `Al` does not match `Bob`).
   - `message-template.test.ts`:
     - `renderBookingMessage(null, vars)` uses `DEFAULT_BOOKING_MESSAGE_TEMPLATE` (`'Hey [Performer], you are booked for [Show] on [Date] ([Time]).'`).
     - Replaces `[Performer]`, `[Date]`, `[Show]`, `[Time]`, `[TicketLink]` (all occurrences).
     - Handles missing/null `ticketUrl` cleanly (`''`) and missing `performanceTime` (defaults to `'10m'` or provided default).
2. Run `npm test -- --watchAll=false app/routes/shows/manage/utils/__tests__` (verify new tests fail before implementation).
3. Implement:
   - `date-parser.ts`:
     ```ts
     export interface ParsedInlineDate {
       isoDate: string;
       hasExplicitTime: boolean;
     }
     export function parseInlineShowDate(input: string): ParsedInlineDate | null
     ```
     Extract optional trailing time (`(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$` or `24h` `HH:MM`), validate month/day calendar rollover (`d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day`), default to `20:00` local when no time is present, and return `{ isoDate: d.toISOString(), hasExplicitTime }`.
   - `fuzzy-match.ts`:
     ```ts
     export interface FuzzyPerformerMatch {
       performer: PerformerProfile;
       score: number; // 0..1, higher is closer
     }
     export function levenshteinDistance(a: string, b: string): number
     export function findFuzzyPerformerMatches(
       typedName: string,
       catalog: PerformerProfile[],
       maxResults = 3
     ): FuzzyPerformerMatch[]
     ```
     Include a small common nickname map (`mike/michael`, `rob/bob/robert`, `bill/will/william`, `chris/christopher`, `matt/matthew`, `dan/danny/daniel`, `dave/david`, `joe/joseph`, `sam/samuel`, `alex/alexander`, `ben/benjamin`, `nick/nicholas`, `tom/thomas`, `jim/james`, `kat/kate/katherine`, `jen/jennifer`, `liz/beth/elizabeth`, `pat/patrick`). Exclude exact normalized matches.
   - `message-template.ts`:
     Export `DEFAULT_BOOKING_MESSAGE_TEMPLATE`, `BookingMessageVars`, and `renderBookingMessage`.
4. Run `npm test -- --watchAll=false app/routes/shows/manage/utils/__tests__` (all pass).
5. Commit: `feat(utils): add inline date parser, fuzzy performer matching, and booking message template`.

---

### Task 3: Service Layer — Show Sharing, Permissions, Duplicate Instance & Performer Edit/Delete

**Complexity:** `routine`
**Consumes:** Task 1 RPCs/columns (`show_shares`, `booking_message_template`, `get_shareable_org_users`, `get_show_shares_with_users`, `share_show_by_email`).
**Produces:**
- Updated `app/services/shows-service.ts` + `app/services/__tests__/shows-service.test.ts`
- Updated `app/services/performer-service.ts` + `app/services/__tests__/performer-service.test.ts`

**Steps (TDD):**
1. Write failing tests in `shows-service.test.ts` and `performer-service.test.ts`:
   - `getShowPermissions('owner')` and `getShowPermissions('admin')` return all `true`; `'editor'` has `canManageLineup`/`canManageDates`/`canEditSettings` `true` and `canArchiveOrDelete`/`canManageShares` `false`; `'viewer'` has only `canView: true`; `null` has all `false`.
   - `getShows(orgId)`: returns shows matching `org_id` plus shows shared with the current user via `show_shares` (deduplicated).
   - `getShareableOrgUsers(orgId)` calls `supabase.rpc('get_shareable_org_users', { target_org_id: orgId })`.
   - `getShowShares(showId)` calls `supabase.rpc('get_show_shares_with_users', { target_show_id: showId })`.
   - `shareShowByEmail(showId, email, role)` calls `supabase.rpc('share_show_by_email', { target_show_id: showId, target_email: email, target_role: role })`.
   - `updateShowShareRole(shareId, role)` updates `show_shares`.
   - `removeShowShare(shareId)` deletes from `show_shares`.
   - `duplicateShowInstance(sourceInstanceId, newShowDateIso)` creates a new `show_instances` row (copying `show_id` and `notes`, `ticket_url: null`) and inserts copies of non-dropped `show_instance_performers` with `booking_status: 'pending'`, `payment_status: 'unpaid'`, preserving `position`, `performance_role`, `performance_time`, `set_duration_minutes`.
   - `performerService.updatePerformerById(id, updates)` updates `performer_profiles` by `.eq('id', id)` and returns mapped `PerformerProfile`.
   - `performerService.deletePerformerById(id)` deletes from `performer_profiles` by `.eq('id', id)`.
2. Run `npm test -- --watchAll=false app/services/__tests__/shows-service.test.ts app/services/__tests__/performer-service.test.ts` (verify failures).
3. Implement in `app/services/shows-service.ts`:
   - Export `ShowRole = 'owner' | 'admin' | 'editor' | 'viewer'`, `ShowShare`, `ShareableUser`, `ShowPermissions`, `getShowPermissions(role: ShowRole | null): ShowPermissions`.
   - Add `booking_message_template?: string | null` to `Show` and `CreateShowData`.
   - Update `getShows(orgId?, options?)`: when `orgId` is provided, query `shows` for `org_id = orgId` AND also query `show_shares` (for current user) + shared `shows` (respecting `is_archived` filter), merging & deduplicating by `id` sorted by `created_at` descending. (If `show_shares` query returns empty/errors when unauthenticated, gracefully return org shows.)
   - Add `getShareableOrgUsers`, `getShowShares`, `shareShowByEmail`, `updateShowShareRole`, `removeShowShare`, `duplicateShowInstance`.
4. Implement `updatePerformerById` and `deletePerformerById` in `app/services/performer-service.ts` (extract a shared `mapRowToPerformerProfile` & `buildPerformerUpdateData` helper to avoid duplicating mapping logic from `updatePerformerProfile`).
5. Run `npm test -- --watchAll=false app/services/__tests__/shows-service.test.ts app/services/__tests__/performer-service.test.ts` (all pass).
6. Commit: `feat(services): add show sharing, duplicate instance, and performer edit/delete`.

---

### Task 4: LineupSlotCell & ShowSettingsModal — Remove `bookedCount×`, Copy Booking Message, ReadOnly & Booking Template

**Complexity:** `routine`
**Consumes:** Task 2 (`DEFAULT_BOOKING_MESSAGE_TEMPLATE`), Task 3 (`Show.booking_message_template`).
**Produces:**
- Updated `app/routes/shows/manage/components/lineup-slot-cell.tsx` + `__tests__/lineup-slot-cell.test.tsx`
- Updated `app/routes/shows/manage/components/show-settings-modal.tsx` + `__tests__/show-settings-modal.test.tsx`

**Steps (TDD):**
1. Update/add tests first:
   - In `lineup-slot-cell.test.tsx`:
     - Update the existing assertion `expect(screen.getByText('7×')).toBeInTheDocument()` to `expect(screen.queryByText('7×')).not.toBeInTheDocument()`, while keeping `drop-warning-badge` assertions.
     - Add test: when `onCopyBookingMessage` is provided, renders a button with `aria-label="Copy booking message for Claire Sundbye"`, clicking it calls `onCopyBookingMessage` and shows `<FaCheck>` feedback when `onCopyBookingMessage` resolves to `true` (or truthy/void).
     - Add test: when `readOnly={true}`, status cycling button, stage name button, time pill, drag handle, and remove button are disabled/not interactive, while the Copy Booking Message button remains enabled.
   - In `show-settings-modal.test.tsx`:
     - Add test: renders `Booking Message Template` textarea prefilled from `show.booking_message_template` (or `DEFAULT_BOOKING_MESSAGE_TEMPLATE`), documents `[Performer]`, `[Date]`, `[Show]`, `[Time]`, `[TicketLink]`, and passes `booking_message_template` in `onSave`.
2. Run tests to verify failure.
3. Update `lineup-slot-cell.tsx`:
   - Add `readOnly?: boolean` and `onCopyBookingMessage?: () => Promise<boolean | void> | boolean | void` to `LineupSlotCellProps`.
   - Remove `{bookedCount}×` `.slot-stat-micro` span (keep `dropCount > 0` `.slot-stat-warn` badge).
   - Add `copiedBooking` local state (`useState(false)`) and Copy Booking Message button (`<FaCopy />` / `<FaCheck className="text-success" />`) in `.slot-meta-group`.
   - Respect `readOnly`: disable empty-slot add trigger, status button, name edit trigger, time edit trigger, drag-and-drop, and hide/disable remove & contact buttons when `readOnly` is true.
4. Update `show-settings-modal.tsx`:
   - Add `bookingMessageTemplate` state initialized from `show.booking_message_template ?? DEFAULT_BOOKING_MESSAGE_TEMPLATE`.
   - Update `onSave` signature to `{ default_performer_time: string; message_template: string | null; booking_message_template: string | null }`.
   - Add `Booking Message Template` `<Form.Group controlId="show-settings-booking-template">` and document `[Performer]`, `[Date]`, `[Show]`, `[Time]`, `[TicketLink]`.
5. Run `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx` (all pass).
6. Commit: `feat(ui): remove cell booking count, add copy booking message and booking template settings`.

---

### Task 5: New Modals — `ShowShareModal`, `FuzzyMatchConfirmModal` & `PerformerEditModal`

**Complexity:** `routine`
**Consumes:** Task 2 (`FuzzyPerformerMatch`), Task 3 (`ShowRole`, `ShowShare`, `ShareableUser`, `PerformerProfile`).
**Produces:**
- `app/routes/shows/manage/components/show-share-modal.tsx` + `__tests__/show-share-modal.test.tsx`
- `app/routes/shows/manage/components/fuzzy-match-confirm-modal.tsx` + `__tests__/fuzzy-match-confirm-modal.test.tsx`
- `app/routes/shows/manage/components/performer-edit-modal.tsx` + `__tests__/performer-edit-modal.test.tsx`

**Steps (TDD):**
1. Write failing tests for each new modal:
   - `show-share-modal.test.tsx`:
     - Renders org user suggestions (`shareableUsers`), email input, role select (`admin`, `editor`, `viewer`), and calls `onShareByEmail(email, role)`.
     - Renders existing `shares` with role dropdown calling `onUpdateRole(share.id, nextRole)` and remove button calling `onRemoveShare(share.id)`.
     - Displays error alert when `onShareByEmail` throws or returns an error.
   - `fuzzy-match-confirm-modal.test.tsx`:
     - Renders each ambiguous item (`typedName` + `matches`), defaults to selecting the top existing match (`useExisting`), allows toggling to `Create "<typedName>"` (`createNew`), and calls `onConfirm(resolutions)` with the chosen `PerformerProfile | null` per item.
     - Calling `Cancel` / close calls `onCancel`.
   - `performer-edit-modal.test.tsx`:
     - Prefills `stageName`, `bio`, `specialties` (comma-separated), `contactEmail`, `contactPhone`, `socialLinks` (`instagram`, `twitter`, `tiktok`, `website`).
     - Validates non-empty `stageName`.
     - Calls `onSave(performer.id, updates)` with parsed `specialties` array and trimmed fields.
2. Run tests to verify failure.
3. Implement the three modal components using React Bootstrap (`Modal`, `Form`, `Button`, `Alert`, `ListGroup`, `Badge`) and `react-icons` (`FaTrash`, `FaShareAlt`, `FaUserCheck`, `FaUserPlus`).
4. Run `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/show-share-modal.test.tsx app/routes/shows/manage/components/__tests__/fuzzy-match-confirm-modal.test.tsx app/routes/shows/manage/components/__tests__/performer-edit-modal.test.tsx` (all pass).
5. Commit: `feat(ui): add ShowShareModal, FuzzyMatchConfirmModal, and PerformerEditModal`.

---

### Task 6: `PerformerStatsDrawer` Edit & Delete Actions

**Complexity:** `routine`
**Consumes:** Task 5 (`PerformerEditModal` prop patterns) and `app/routes/shows/manage/components/performer-stats-drawer.tsx`.
**Produces:**
- Updated `app/routes/shows/manage/components/performer-stats-drawer.tsx` + `__tests__/performer-stats-drawer.test.tsx`

**Steps (TDD):**
1. Write failing tests in `performer-stats-drawer.test.tsx`:
   - When `canEditPerformers={true}`, renders Edit (`aria-label="Edit <stageName>"`) and Delete (`aria-label="Delete <stageName>"`) buttons for external performers (`userId === null`), and hides/omits Delete/Edit for auth-linked performers (`userId !== null`).
   - Clicking Edit calls `onEditPerformer(performer)`.
   - Clicking Delete calls `onDeletePerformer(performer)`.
   - When `canEditPerformers={false}` (or omitted), Actions column is not rendered.
2. Run `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx` (verify failure).
3. Update `performer-stats-drawer.tsx`:
   - Add `canEditPerformers?: boolean`, `onEditPerformer?: (performer: PerformerProfile) => void`, `onDeletePerformer?: (performer: PerformerProfile) => void` to `PerformerStatsDrawerProps`.
   - Include `performer: p` in the memoized `rows` objects and render an Actions `<td>` with `<FaEdit />` and `<FaTrash />` buttons when `canEditPerformers && row.performer.userId === null`.
4. Run `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/performer-stats-drawer.test.tsx` (all pass).
5. Commit: `feat(ui): add edit and delete actions for external performers in PerformerStatsDrawer`.

---

### Task 7: `ScheduleSheet` — Permissions, Share Button, Inline New Date Column, Duplicate Date, Inline Date Edit & Booking Message Copy

**Complexity:** `judgment`
**Consumes:** Task 2 (`parseInlineShowDate`, `renderBookingMessage`), Task 3 (`ShowPermissions`, `getShowPermissions`), Task 4 (`LineupSlotCell` `readOnly` & `onCopyBookingMessage`).
**Produces:**
- Updated `app/routes/shows/manage/components/schedule-sheet.tsx`
- Updated `app/app.css`
- Updated `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`

**Steps (TDD):**
1. Write failing tests in `schedule-sheet.test.tsx`:
   - **Permissions:** When `permissions={getShowPermissions('viewer')}`, hides `Archive Show`, `Share`, `Settings`, `Add Show Date`, Duplicate, Delete, and trailing `New Date` column, and renders `LineupSlotCell` as `readOnly`. When `permissions` is omitted, defaults to full owner permissions so existing tests stay green.
   - **Share button:** When `permissions.canManageShares` and `onOpenShareModal` are provided, renders `Share` button and calls `onOpenShareModal` on click.
   - **Inline New Date column:** Renders trailing `New Date` `<input aria-label="New show date">` column; typing `"12/20/2026"` and pressing `Enter` calls `onCreateInlineInstance(isoDate)`; typing invalid date shows inline validation error without clearing input; pasting multi-line text (`"12/20/2026\nAlice\nBob"`) calls `onCreateInlineInstance(isoDate, ['Alice', 'Bob'])`. When `instances.length === 0`, keeps `"No show dates scheduled yet"` and also renders the inline New Date input.
   - **Duplicate date:** Clicking Duplicate (`aria-label="Duplicate show date ..."`) calls `onDuplicateInstance(instance.id)`.
   - **Inline date header editing:** When `editingDateInstanceId === instance.id` (or clicking the date header when `canManageDates`), shows an auto-focused `<input aria-label="Edit show date">` that commits via `onUpdateInstanceDate(instance.id, isoDate)` on `Enter`/blur and cancels on `Escape`.
   - **Copy booking message:** Clicking copy booking message inside a slot cell copies `renderBookingMessage(...)` to `navigator.clipboard.writeText`.
2. Run `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` (verify failures).
3. Update `schedule-sheet.tsx` and `app/app.css`:
   - Add optional props: `permissions?: ShowPermissions` (default `getShowPermissions('owner')`), `editingDateInstanceId?: string | null`, `onCancelEditDate?: () => void`, `onStartEditDate?: (instanceId: string) => void`, `onUpdateInstanceDate?: (instanceId: string, newIsoDate: string) => Promise<void> | void`, `onDuplicateInstance?: (instanceId: string) => void`, `onCreateInlineInstance?: (isoDate: string, performerLines?: string[]) => Promise<void> | void`, `onOpenShareModal?: () => void`.
   - Add `.schedule-new-date-col` styling in `app/app.css`.
   - Implement inline New Date input (`Enter`/blur + `onPaste` multi-line detection) in both the empty state and the trailing table column, plus Duplicate button (`<FaCopy />`), inline date header edit input, and `onCopyBookingMessage` on `LineupSlotCell`.
4. Run `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` (all pass).
5. Commit: `feat(schedule-sheet): add permissions, share button, inline new date, duplicate, and booking copy`.

---

### Task 8: `ManageShow` & `ShowsProducing` Integration

**Complexity:** `judgment`
**Consumes:** Tasks 2–7 (all utilities, services, modals, `PerformerStatsDrawer`, and `ScheduleSheet`).
**Produces:**
- Updated `app/routes/shows/manage/manage-shows.tsx` + `__tests__/manage-shows.test.tsx`
- Updated `app/routes/shows/shows-producing.tsx` + `__tests__/shows-producing.test.tsx`

**Steps (TDD):**
1. Write failing integration tests:
   - `shows-producing.test.tsx`:
     - Displays `"Shared"` badge on show cards where `show.created_by !== user.id`.
     - Hides Archive and Permanent Delete buttons when user is not owner/admin (e.g., `show_shares` role is `editor` or `viewer`).
   - `manage-shows.test.tsx`:
     - Derives `permissions` from `show.created_by`, `user.id`, `isAdmin`, and `showsService.getShowShares(showId)`.
     - Fuzzy match confirmation: selecting or pasting a near-match name opens `FuzzyMatchConfirmModal`; confirming `"Use existing"` adds the existing performer without calling `createExternalPerformer`.
     - Inline New Date creation & multi-line paste creates instance and adds performers (passing unrecognized names through fuzzy confirmation).
     - Duplicate date creates new instance at `max(lastInstance, sourceInstance) + 7 days` with non-dropped lineup/backups and sets `editingDateInstanceId` to the new instance.
     - Performer edit & delete from `PerformerStatsDrawer` updates `performersCatalog` and `instancePerformers`.
     - Saving `ShowSettingsModal` persists `booking_message_template`.
2. Run `npm test -- --watchAll=false app/routes/shows/__tests__/shows-producing.test.tsx app/routes/shows/manage/__tests__/manage-shows.test.tsx` (verify failures).
3. Update `app/routes/shows/shows-producing.tsx`:
   - Fetch user's shares or role info as needed (or use `user_role` / `created_by !== user?.id` + `getShowShares` / `isAdmin`) to render `<Badge bg="info">Shared</Badge>` and gate Archive/Delete buttons with `canArchiveOrDelete`.
4. Update `app/routes/shows/manage/manage-shows.tsx`:
   - Compute `userShowRole` and `permissions = getShowPermissions(userShowRole)`.
   - Add state & handlers for `ShowShareModal`, `FuzzyMatchConfirmModal` (promisified or callback-based resolver `resolveAmbiguousPerformers(names)` used by both `resolvePerformerFromSelection` and `handleMultiLinePaste` / `handleCreateInlineInstance`), `PerformerEditModal`, `handleDeletePerformer` (with `window.confirm` warning about cascade deletion of bookings and contact logs), `handleDuplicateInstance`, `handleCreateInlineInstance`, `handleUpdateInstanceDate`, and `booking_message_template` in `handleSaveSettings`.
5. Run `npm test -- --watchAll=false` across the whole Jest suite to verify all unit and integration tests pass.
6. Commit: `feat(shows): wire collaboration permissions, inline dates, fuzzy match, and performer CRUD`.

---

### Task 9: Playwright E2E Tests & Full Verification

**Complexity:** `judgment`
**Consumes:** Tasks 1–8.
**Produces:** `e2e/show-collaboration-ux.spec.ts` and verified green typecheck, lint, unit tests, and E2E tests.

**Steps:**
1. Create `e2e/show-collaboration-ux.spec.ts` covering:
   - Inline New Date column: typing a date creates a new column; multi-line paste creates date + performers.
   - Duplicate show date: duplicates lineup/backups, focuses new header, updates date inline.
   - Fuzzy performer matching: typing near-match name prompts confirmation modal; choosing existing performer prevents duplicate creation.
   - Edit & delete external performer from `Roster & Stats` drawer.
   - Verify `bookedCount×` is absent from lineup cells; configure `booking_message_template` in Show Settings and copy booking message from a cell.
   - Show sharing: share show with another user (`viewer` / `editor`), verify `"Shared"` badge on `/shows/producing`, and verify permission enforcement on `/shows/:showId/manage`.
2. Run full verification:
   - `npm run typecheck`
   - `npm run lint`
   - `npm test -- --watchAll=false`
   - `npx playwright test e2e/show-collaboration-ux.spec.ts` (if local Supabase + dev server are running; otherwise document exact E2E status).
3. Commit: `test(e2e): add Playwright tests for collaboration, inline dates, fuzzy match, and booking messages`.
