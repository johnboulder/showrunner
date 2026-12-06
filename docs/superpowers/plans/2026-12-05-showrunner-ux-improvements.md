# Showrunner UX & Show Management Improvements — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver six UX and show management improvements across Showrunner's schedule spreadsheet, show settings, ticket links, archival workflow, and post-login navigation, backed by Jest unit tests and Playwright E2E tests.

**Architecture:**
1. Extend `shows` (`default_performer_time`, `message_template`, `is_archived`, `archived_at`, `archived_by`) and `show_instances` (`ticket_url`) via a sequential SQL migration and `showsService` updates, inheriting existing org-scoped RLS policies.
2. Route all authenticated entry points (`/`, `/login`, `/auth/callback`, `/auth/reset-password`, `/shows`, and `Navbar.Brand`) directly to `/shows/producing` (or `/shows/performing` for performer-only users) via a shared `getShowsNavTarget` helper.
3. Add `message-template.ts` and `ShowSettingsModal` for per-show default performer times and group chat templates (`[Date]`, `[Show]`, `[TicketLink]`).
4. Intercept multi-line `onPaste` in `PerformerTypeahead` -> `LineupSlotCell` -> `ManageShow.handleMultiLinePaste`, deduplicating against active performers on the target date and auto-creating missing `performer_profiles`.
5. Update `app/app.css` to size `.schedule-sheet-table` columns to content (`170px`–`280px`) and wire toolbar/header actions in `ScheduleSheet` (Archive Show, Settings, Copy Group Chat Message, Ticket Link Add/Edit/Copy).
6. Replace active-show deletion with archival in `ManageShow` and `ShowsProducing`, adding an `Archived Shows` view with `Restore` and permanent `Delete`.

**Tech Stack:** React 19, React Router 7 (SPA mode), TypeScript, React Bootstrap 2 / Bootstrap 5, `react-icons`, Supabase (Postgres + Auth + RLS), Jest + React Testing Library, Playwright.

---

## File Map

### Created Files
- `supabase/migrations/20261205000000_show_settings_ticket_url_archive.sql` — Schema migration for show settings, archival, and `ticket_url`.
- `app/utils/shows-nav.ts` — Shared `getShowsNavTarget(isProducer, isPerformer)` helper.
- `app/routes/shows/manage/utils/message-template.ts` — `DEFAULT_MESSAGE_TEMPLATE`, `formatShowDateForMessage`, `renderGroupChatMessage`.
- `app/routes/shows/manage/utils/__tests__/message-template.test.ts` — Unit tests for message template rendering.
- `app/routes/shows/manage/components/show-settings-modal.tsx` — Show Settings modal component.
- `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx` — Unit tests for `ShowSettingsModal`.
- `e2e/show-ux-improvements.spec.ts` — Playwright E2E tests for multi-line paste, show settings, ticket links, column widths, and archive/restore/delete.

### Modified Files
- `app/services/shows-service.ts` — `Show`, `ShowInstance`, `CreateShowData`, `UpdateShowData`, `CreateShowInstanceData`, `UpdateShowInstanceData`, `getShows`, `archiveShow`, `unarchiveShow`.
- `app/services/__tests__/shows-service.test.ts` — Unit tests for archival, settings, `ticket_url`, and `getShows` filtering.
- `app/routes/_index.tsx`, `app/components/supabase-login-page.tsx`, `app/routes/auth/callback.tsx`, `app/components/password-reset-page.tsx`, `app/routes/shows/shows.tsx`, `app/components/nav-bar.tsx` — Direct landing on `/shows/producing` (role-aware).
- `app/routes/__tests__/_index.test.tsx`, `app/components/__tests__/supabase-login-page.test.tsx`, `app/components/__tests__/nav-bar.test.tsx`, `app/routes/shows/__tests__/shows.test.tsx`, `app/routes/auth/__tests__/auth-routes.test.tsx` — Updated navigation/redirect tests.
- `app/routes/shows/manage/components/performer-typeahead.tsx` & `app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx` — Multi-line `onPaste` interception.
- `app/routes/shows/manage/components/lineup-slot-cell.tsx` & `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx` — Forward `onMultiLinePaste` and close edit mode.
- `app/app.css` — Content-fit column widths (`170px`–`280px`) on `.schedule-sheet-table`.
- `app/routes/shows/manage/components/schedule-sheet.tsx` & `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` — Archive button, Settings button, Copy Message button, Ticket Link header controls, `onMultiLinePaste` wiring.
- `app/routes/shows/manage/manage-shows.tsx` & `app/routes/shows/manage/__tests__/manage-shows.test.tsx` — Integration of `handleMultiLinePaste`, `ShowSettingsModal`, `default_performer_time`, ticket link modals, and `handleArchiveShow`.
- `app/routes/shows/shows-producing.tsx` & `app/routes/shows/__tests__/shows-producing.test.tsx` — Archive button on active cards + `Active Shows` / `Archived Shows` toggle with Restore & permanent Delete.
- `e2e/shows-navigation.spec.ts` & `e2e/show-lifecycle.spec.ts` — Updated E2E tests for direct landing and archival workflow.

---

### Task 1: Database Migration & `showsService` Extensions

**Complexity:** `routine`
**Consumes:** None
**Produces:** `supabase/migrations/20261205000000_show_settings_ticket_url_archive.sql`, updated types & archival/settings/ticket-link methods in `app/services/shows-service.ts`.

**Files:**
- Create: `supabase/migrations/20261205000000_show_settings_ticket_url_archive.sql`
- Modify: `app/services/shows-service.ts`
- Modify: `app/services/__tests__/shows-service.test.ts`

- [ ] **Step 1: Write failing unit tests in `app/services/__tests__/shows-service.test.ts`**

Add tests for:
1. `getShows(orgId)` defaults to filtering `.eq('is_archived', false)`.
2. `getShows(orgId, { archivedOnly: true })` filters `.eq('is_archived', true)`.
3. `getShows(orgId, { includeArchived: true })` does not add an `is_archived` filter.
4. `archiveShow(id)` authenticates via `supabase.auth.getUser()`, updates `is_archived: true`, `archived_at`, `archived_by: user.id`, `updated_at`, and returns `{ data, error }`; returns `{ data: null, error: { message: 'User not authenticated' } }` when unauthenticated.
5. `unarchiveShow(id)` updates `is_archived: false`, `archived_at: null`, `archived_by: null`, `updated_at`, and returns `{ data, error }`.
6. `updateShow(id, { default_performer_time: '7m', message_template: 'Hi [Date]' })` forwards settings fields.
7. `createShowInstance` and `updateShowInstance` forward `ticket_url`.

- [ ] **Step 2: Run Jest to verify new tests fail**

Run: `npm test -- --watchAll=false app/services/__tests__/shows-service.test.ts`
Expected: FAIL on new assertions (`archiveShow` / `unarchiveShow` not defined, `getShows` missing `is_archived` filter).

- [ ] **Step 3: Create SQL migration `supabase/migrations/20261205000000_show_settings_ticket_url_archive.sql`**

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

- [ ] **Step 4: Update `app/services/shows-service.ts`**

1. Extend `Show`:
   ```ts
   export interface Show {
     id: string;
     created_by: string;
     org_id: string;
     title: string;
     description?: string;
     default_performer_time?: string | null;
     message_template?: string | null;
     is_archived?: boolean;
     archived_at?: string | null;
     archived_by?: string | null;
     created_at: string;
     updated_at: string;
   }
   ```
2. Extend `ShowInstance` and `CreateShowInstanceData` / `UpdateShowInstanceData`:
   ```ts
   export interface ShowInstance {
     id: string;
     show_id: string;
     created_by: string;
     show_date: string;
     notes?: string;
     ticket_url?: string | null;
     created_at: string;
     updated_at: string;
     performers?: ShowInstancePerformer[];
   }
   ```
   ```ts
   export interface CreateShowData {
     title: string;
     description?: string;
     org_id: string;
     default_performer_time?: string | null;
     message_template?: string | null;
   }

   export type UpdateShowData = Partial<Omit<CreateShowData, 'org_id'>>;

   export interface CreateShowInstanceData {
     show_id: string;
     show_date: string;
     notes?: string;
     ticket_url?: string | null;
   }

   export type UpdateShowInstanceData = Partial<Omit<CreateShowInstanceData, 'show_id'>>;
   ```
3. Update `updateShow(id: string, showData: UpdateShowData)` and `updateShowInstance(id: string, instanceData: UpdateShowInstanceData)` signatures.
4. Update `getShows(orgId?: string, options?: { includeArchived?: boolean; archivedOnly?: boolean })`:
   ```ts
   async getShows(
     orgId?: string,
     options?: { includeArchived?: boolean; archivedOnly?: boolean }
   ): Promise<{ data: Show[] | null; error: any }> {
     let query = supabase.from('shows').select('*');

     if (orgId) {
       query = query.eq('org_id', orgId);
     }
     if (options?.archivedOnly) {
       query = query.eq('is_archived', true);
     } else if (!options?.includeArchived) {
       query = query.eq('is_archived', false);
     }

     const { data, error } = await query.order('created_at', { ascending: false });
     return { data, error };
   }
   ```
5. Add `archiveShow(id: string)` and `unarchiveShow(id: string)`:
   ```ts
   async archiveShow(id: string): Promise<{ data: Show | null; error: any }> {
     const { data: { user } } = await supabase.auth.getUser();
     if (!user) {
       return { data: null, error: { message: 'User not authenticated' } };
     }
     const now = new Date().toISOString();
     const { data, error } = await supabase
       .from('shows')
       .update({
         is_archived: true,
         archived_at: now,
         archived_by: user.id,
         updated_at: now,
       })
       .eq('id', id)
       .select()
       .single();
     return { data, error };
   },

   async unarchiveShow(id: string): Promise<{ data: Show | null; error: any }> {
     const { data, error } = await supabase
       .from('shows')
       .update({
         is_archived: false,
         archived_at: null,
         archived_by: null,
         updated_at: new Date().toISOString(),
       })
       .eq('id', id)
       .select()
       .single();
     return { data, error };
   },
   ```

- [ ] **Step 5: Run Jest tests and typecheck**

Run: `npm test -- --watchAll=false app/services/__tests__/shows-service.test.ts && npm run typecheck`
Expected: PASS (all tests in `shows-service.test.ts` pass, no type errors).

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20261205000000_show_settings_ticket_url_archive.sql app/services/shows-service.ts app/services/__tests__/shows-service.test.ts
git commit -m "feat: add show settings, ticket_url, and archival schema and service methods"
```

---

### Task 2: Direct Landing on Shows Page After Login

**Complexity:** `routine`
**Consumes:** None
**Produces:** `app/utils/shows-nav.ts` (`getShowsNavTarget`), direct `/shows/producing` (role-aware) redirects across auth, home, `/shows`, and `NavBar`.

**Files:**
- Create: `app/utils/shows-nav.ts`
- Modify: `app/routes/_index.tsx`
- Modify: `app/components/supabase-login-page.tsx`
- Modify: `app/routes/auth/callback.tsx`
- Modify: `app/components/password-reset-page.tsx`
- Modify: `app/routes/shows/shows.tsx`
- Modify: `app/components/nav-bar.tsx`
- Modify: `app/routes/__tests__/_index.test.tsx`
- Modify: `app/components/__tests__/supabase-login-page.test.tsx`
- Modify: `app/components/__tests__/nav-bar.test.tsx`
- Modify: `app/routes/shows/__tests__/shows.test.tsx`
- Modify: `app/routes/auth/__tests__/auth-routes.test.tsx`

- [ ] **Step 1: Update/write failing tests for direct landing**

1. `app/routes/shows/__tests__/shows.test.tsx`: Mock `useRole` (`isProducer: true, isPerformer: false`), render `Shows` inside `MemoryRouter` with `<Routes>` for `/shows`, `/shows/producing`, `/shows/performing`, and assert:
   - Producer / dual-role redirects to `/shows/producing` (2-card hub is no longer rendered).
   - Performer-only (`isPerformer: true, isProducer: false`) redirects to `/shows/performing`.
2. `app/routes/__tests__/_index.test.tsx`: Mock `useRole` (default `isProducer: true, isPerformer: false`), update `/shows` route assertion to expect redirect to `/shows/producing` when authenticated (and `/shows/performing` for performer-only).
3. `app/components/__tests__/supabase-login-page.test.tsx`: Mock `useRole` and assert authenticated redirect goes to `/shows/producing` (or `/shows/performing` for performer-only).
4. `app/routes/auth/__tests__/auth-routes.test.tsx`: Update line 202 expectation from `expect(mockNavigate).toHaveBeenCalledWith('/shows')` to `expect(mockNavigate).toHaveBeenCalledWith('/shows/producing')`.
5. `app/components/__tests__/nav-bar.test.tsx`: Update `Navbar.Brand` link assertions to expect `/shows/producing` for producer/dual-role authenticated users and `/shows/performing` for performer-only users.

- [ ] **Step 2: Run affected tests to verify they fail**

Run: `npm test -- --watchAll=false app/routes/shows/__tests__/shows.test.tsx app/routes/__tests__/_index.test.tsx app/components/__tests__/supabase-login-page.test.tsx app/routes/auth/__tests__/auth-routes.test.tsx app/components/__tests__/nav-bar.test.tsx`
Expected: FAIL on the updated expectations.

- [ ] **Step 3: Create `app/utils/shows-nav.ts`**

```ts
export function getShowsNavTarget(isProducer: boolean, isPerformer: boolean): string {
  if (isPerformer && !isProducer) return '/shows/performing';
  return '/shows/producing';
}
```

- [ ] **Step 4: Update entry points, `shows.tsx`, and `nav-bar.tsx`**

1. `app/routes/_index.tsx`: Import `useRole` from `../contexts/role-context` and `getShowsNavTarget` from `../utils/shows-nav`. Replace `<Navigate to="/shows" replace />` with `<Navigate to={getShowsNavTarget(isProducer, isPerformer)} replace />`.
2. `app/components/supabase-login-page.tsx`: Import `useRole` from `~/contexts/role-context` and `getShowsNavTarget` from `~/utils/shows-nav`. Replace `<Navigate to="/shows" replace />` with `<Navigate to={getShowsNavTarget(isProducer, isPerformer)} replace />`.
3. `app/routes/auth/callback.tsx`: Replace `navigate('/shows');` with `navigate('/shows/producing');`.
4. `app/components/password-reset-page.tsx`: Replace `buildAppPath('/shows')` with `buildAppPath('/shows/producing')`.
5. `app/routes/shows/shows.tsx`:
   ```tsx
   import React from 'react';
   import { Navigate } from 'react-router';
   import { ProtectedRoute } from '../../components/protected-route';
   import { useRole } from '../../contexts/role-context';
   import { getShowsNavTarget } from '../../utils/shows-nav';

   export const meta = () => {
     return [{ title: 'Shows - Showrunner' }, { name: 'description', content: 'Manage your shows' }];
   };

   function Shows() {
     const { isProducer, isPerformer } = useRole();
     return (
       <ProtectedRoute>
         <Navigate to={getShowsNavTarget(isProducer, isPerformer)} replace />
       </ProtectedRoute>
     );
   }

   export default Shows;
   ```
6. `app/components/nav-bar.tsx`: Import `getShowsNavTarget` from `../utils/shows-nav` (removing local `getShowsNavTarget`) and update `Navbar.Brand`:
   ```tsx
   <Navbar.Brand
     as={Link}
     to={isAuthenticated ? getShowsNavTarget(isProducer, isPerformer) : '/'}
     onClick={closeMenu}
   >
     Showrunner
   </Navbar.Brand>
   ```

- [ ] **Step 5: Run tests and typecheck**

Run: `npm test -- --watchAll=false app/routes/shows/__tests__/shows.test.tsx app/routes/__tests__/_index.test.tsx app/components/__tests__/supabase-login-page.test.tsx app/routes/auth/__tests__/auth-routes.test.tsx app/components/__tests__/nav-bar.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/utils/shows-nav.ts app/routes/_index.tsx app/components/supabase-login-page.tsx app/routes/auth/callback.tsx app/components/password-reset-page.tsx app/routes/shows/shows.tsx app/components/nav-bar.tsx app/routes/__tests__/_index.test.tsx app/components/__tests__/supabase-login-page.test.tsx app/components/__tests__/nav-bar.test.tsx app/routes/shows/__tests__/shows.test.tsx app/routes/auth/__tests__/auth-routes.test.tsx
git commit -m "feat: route authenticated users directly to shows producing page"
```

---

### Task 3: Message Template Utility & Show Settings Modal

**Complexity:** `routine`
**Consumes:** `Show` interface from `app/services/shows-service.ts` (Task 1), `normalizePerformanceTime` and `DEFAULT_PERFORMANCE_TIME` from `app/routes/shows/manage/utils/performance-time.ts`.
**Produces:** `app/routes/shows/manage/utils/message-template.ts` and `app/routes/shows/manage/components/show-settings-modal.tsx`.

**Files:**
- Create: `app/routes/shows/manage/utils/message-template.ts`
- Create: `app/routes/shows/manage/utils/__tests__/message-template.test.ts`
- Create: `app/routes/shows/manage/components/show-settings-modal.tsx`
- Create: `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`

- [ ] **Step 1: Write failing unit tests for `message-template.ts` and `ShowSettingsModal`**

1. `app/routes/shows/manage/utils/__tests__/message-template.test.ts`:
   - `DEFAULT_MESSAGE_TEMPLATE` equals `'Reminder: [Show] on [Date]'`.
   - `formatShowDateForMessage('2026-12-20T20:00:00Z')` returns a non-empty readable date+time string (and returns raw input if invalid date).
   - `renderGroupChatMessage` replaces `[Date]`, `[Show]`, and `[TicketLink]` (multiple occurrences supported via `replaceAll`).
   - When `ticketUrl` is `null` or `undefined` or whitespace, `[TicketLink]` is replaced with `''`.
   - When `template` is empty/whitespace, falls back to `DEFAULT_MESSAGE_TEMPLATE`.
2. `app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`:
   - Renders `Default Performer Time` input prefilled with `show.default_performer_time` (or `DEFAULT_PERFORMANCE_TIME` when null/undefined).
   - Renders `Group Chat Message Template` textarea prefilled with `show.message_template` (or `DEFAULT_MESSAGE_TEMPLATE` when null/undefined).
   - Renders variable reference help documenting `[Date]`, `[Show]`, and `[TicketLink]`.
   - Entering an invalid time (`0m`, `abc`) and submitting shows an inline validation error and does not call `onSave`.
   - Entering a valid time (`7` -> normalized to `7m`) and custom template and submitting calls `onSave({ default_performer_time: '7m', message_template: '...' })`.

- [ ] **Step 2: Run Jest to verify tests fail (files don't exist yet)**

Run: `npm test -- --watchAll=false app/routes/shows/manage/utils/__tests__/message-template.test.ts app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx`
Expected: FAIL (cannot find module).

- [ ] **Step 3: Implement `app/routes/shows/manage/utils/message-template.ts`**

```ts
export const DEFAULT_MESSAGE_TEMPLATE = 'Reminder: [Show] on [Date]';

export function formatShowDateForMessage(showDateIso: string): string {
  const date = new Date(showDateIso);
  if (Number.isNaN(date.getTime())) {
    return showDateIso;
  }
  const datePart = date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} at ${timePart}`;
}

export interface GroupChatMessageVars {
  showTitle: string;
  showDateIso: string;
  ticketUrl?: string | null;
}

export function renderGroupChatMessage(
  template: string | null | undefined,
  vars: GroupChatMessageVars
): string {
  const source = template && template.trim().length > 0 ? template : DEFAULT_MESSAGE_TEMPLATE;
  const formattedDate = formatShowDateForMessage(vars.showDateIso);
  const ticketLink = vars.ticketUrl?.trim() ?? '';

  return source
    .replaceAll('[Date]', formattedDate)
    .replaceAll('[Show]', vars.showTitle)
    .replaceAll('[TicketLink]', ticketLink);
}
```

- [ ] **Step 4: Implement `app/routes/shows/manage/components/show-settings-modal.tsx`**

```tsx
import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Alert } from 'react-bootstrap';
import type { Show } from '~/services/shows-service';
import { DEFAULT_PERFORMANCE_TIME, normalizePerformanceTime } from '../utils/performance-time';
import { DEFAULT_MESSAGE_TEMPLATE } from '../utils/message-template';

export interface ShowSettingsModalProps {
  open: boolean;
  show: Show;
  onClose: () => void;
  onSave: (updates: {
    default_performer_time: string;
    message_template: string | null;
  }) => Promise<void> | void;
}

export function ShowSettingsModal({ open, show, onClose, onSave }: ShowSettingsModalProps) {
  const [defaultTime, setDefaultTime] = useState(
    show.default_performer_time || DEFAULT_PERFORMANCE_TIME
  );
  const [messageTemplate, setMessageTemplate] = useState(
    show.message_template ?? DEFAULT_MESSAGE_TEMPLATE
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDefaultTime(show.default_performer_time || DEFAULT_PERFORMANCE_TIME);
      setMessageTemplate(show.message_template ?? DEFAULT_MESSAGE_TEMPLATE);
      setValidationError(null);
    }
  }, [open, show.id, show.default_performer_time, show.message_template]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePerformanceTime(defaultTime);
    if (!normalized) {
      setValidationError('Enter a valid positive duration such as 5m, 10m, or 1h.');
      return;
    }

    setValidationError(null);
    setIsSaving(true);
    try {
      const trimmedTemplate = messageTemplate.trim();
      await onSave({
        default_performer_time: normalized,
        message_template: trimmedTemplate.length > 0 ? messageTemplate : null,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal show={open} onHide={onClose}>
      <Modal.Header closeButton>
        <Modal.Title>Show Settings</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {validationError && (
            <Alert variant="danger" role="alert" className="py-2 small">
              {validationError}
            </Alert>
          )}

          <Form.Group className="mb-3" controlId="show-settings-default-time">
            <Form.Label>Default Performer Time</Form.Label>
            <Form.Control
              type="text"
              placeholder="e.g. 5m, 10m, 1h"
              value={defaultTime}
              onChange={(e) => setDefaultTime(e.target.value)}
            />
            <Form.Text className="text-muted">
              Applied automatically when adding performers to this show.
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-2" controlId="show-settings-message-template">
            <Form.Label>Group Chat Message Template</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
            />
          </Form.Group>

          <div className="bg-light border rounded p-2 small text-muted">
            <div className="fw-semibold text-dark mb-1">Available variables:</div>
            <div><code>[Date]</code> — Date and time of the show</div>
            <div><code>[Show]</code> — Show title</div>
            <div><code>[TicketLink]</code> — Ticket URL for that show date</div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Settings'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
```

- [ ] **Step 5: Run Jest tests and typecheck**

Run: `npm test -- --watchAll=false app/routes/shows/manage/utils/__tests__/message-template.test.ts app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/routes/shows/manage/utils/message-template.ts app/routes/shows/manage/utils/__tests__/message-template.test.ts app/routes/shows/manage/components/show-settings-modal.tsx app/routes/shows/manage/components/__tests__/show-settings-modal.test.tsx
git commit -m "feat: add message template utility and show settings modal"
```

---

### Task 4: Multi-Line Paste in `PerformerTypeahead` & `LineupSlotCell`

**Complexity:** `routine`
**Consumes:** None
**Produces:** `onMultiLinePaste?: (lines: string[]) => void` prop on `PerformerTypeahead` and `LineupSlotCell`.

**Files:**
- Modify: `app/routes/shows/manage/components/performer-typeahead.tsx`
- Modify: `app/routes/shows/manage/components/lineup-slot-cell.tsx`
- Modify: `app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`
- Modify: `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`

- [ ] **Step 1: Write failing unit tests**

1. `app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx`:
   - Single-line paste (e.g. `'Alice'`) does NOT call `onMultiLinePaste` and does NOT prevent default.
   - Multi-line paste with `\n` (`'Alice\n\nBob\n  Charlie  \n'`) calls `onMultiLinePaste(['Alice', 'Bob', 'Charlie'])` and calls `preventDefault()`.
   - Multi-line paste with `\r\n` (`'Alice\r\nBob\r\n'`) calls `onMultiLinePaste(['Alice', 'Bob'])`.
   - Multi-line paste where only 1 non-empty line remains (`'Alice\n\n'`) does NOT trigger `onMultiLinePaste`.
2. `app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`:
   - Clicking empty slot trigger opens `PerformerTypeahead`; pasting multiple lines invokes `onMultiLinePaste(['Alice', 'Bob'])` and closes editing mode (input unmounts).
   - Clicking occupied slot name opens `PerformerTypeahead`; pasting multiple lines invokes `onMultiLinePaste(['Alice', 'Bob'])` and closes editing mode.

- [ ] **Step 2: Run Jest to verify new tests fail**

Run: `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Update `app/routes/shows/manage/components/performer-typeahead.tsx`**

1. Add `onMultiLinePaste?: (lines: string[]) => void;` to `PerformerTypeaheadProps` and destructure it in `PerformerTypeahead`.
2. Add `handlePaste`:
   ```tsx
   const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
     if (!onMultiLinePaste) return;
     const text = e.clipboardData.getData('text/plain');
     const lines = text
       .split(/\r?\n/)
       .map((line) => line.trim())
       .filter((line) => line.length > 0);
     if (lines.length > 1) {
       e.preventDefault();
       onMultiLinePaste(lines);
     }
   };
   ```
3. Attach `onPaste={handlePaste}` to the `<input>` element.

- [ ] **Step 4: Update `app/routes/shows/manage/components/lineup-slot-cell.tsx`**

1. Add `onMultiLinePaste?: (lines: string[]) => void;` to `LineupSlotCellProps` and destructure it.
2. Add helper:
   ```tsx
   const handleMultiLinePaste = onMultiLinePaste
     ? (lines: string[]) => {
         setIsEditingName(false);
         onMultiLinePaste(lines);
       }
     : undefined;
   ```
3. Pass `onMultiLinePaste={handleMultiLinePaste}` to both `<PerformerTypeahead>` instances (empty slot editing and occupied slot editing).

- [ ] **Step 5: Run Jest tests and typecheck**

Run: `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/routes/shows/manage/components/performer-typeahead.tsx app/routes/shows/manage/components/lineup-slot-cell.tsx app/routes/shows/manage/components/__tests__/performer-typeahead.test.tsx app/routes/shows/manage/components/__tests__/lineup-slot-cell.test.tsx
git commit -m "feat: intercept multi-line paste in PerformerTypeahead and LineupSlotCell"
```

---

### Task 5: Show Date Column Widths & `ScheduleSheet` Header/Toolbar Updates

**Complexity:** `judgment`
**Consumes:** `Show.message_template`, `ShowInstance.ticket_url` (Task 1), `DEFAULT_MESSAGE_TEMPLATE`, `renderGroupChatMessage` (Task 3), `LineupSlotCell` `onMultiLinePaste` (Task 4).
**Produces:** Content-fit CSS column widths in `app/app.css` and updated `ScheduleSheet` component with Archive Show, Settings, Copy Group Chat Message, Ticket Link Add/Edit/Copy, and `onMultiLinePaste` forwarding.

**Files:**
- Modify: `app/app.css`
- Modify: `app/routes/shows/manage/components/schedule-sheet.tsx`
- Modify: `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`

- [ ] **Step 1: Update `app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx` with failing tests**

Add/update tests for:
1. Toolbar renders `Archive Show` button when `onArchiveShow` is provided (and does NOT render `Delete Show`).
2. Toolbar renders `Settings` button when `onOpenSettings` is provided and calls `onOpenSettings` on click.
3. Column header renders `Copy group chat message for ...` button; clicking copies rendered message using `renderGroupChatMessage` to `navigator.clipboard.writeText` and shows copied feedback (`FaCheck`).
4. Column header clipboard error: when `navigator.clipboard.writeText` rejects (or clipboard is unavailable), calls `onCopyError`.
5. Column header Ticket Link controls:
   - When `instance.ticket_url` is empty/undefined: renders `Add ticket link for ...` button, clicking calls `onEditTicketLink(instance)`.
   - When `instance.ticket_url` is present: renders `Copy ticket link for ...` (copies `instance.ticket_url` to clipboard) and `Edit ticket link for ...` (calls `onEditTicketLink(instance)`).
6. Pasting multiple lines into a `LineupSlotCell` calls `onMultiLinePaste(instanceId, existingSlot, targetPosition, lines)`.

- [ ] **Step 2: Run Jest to verify new tests fail**

Run: `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Update `app/app.css`**

Update `.schedule-sheet-table` and header/cell rules:
```css
.schedule-sheet-table {
  width: max-content;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: auto;
  font-size: 12.5px;
  line-height: 1.25;
}

.schedule-sheet-table thead th:not(.schedule-sheet-idx-col),
.schedule-sheet-table tbody td:not(.schedule-sheet-idx-col) {
  min-width: 170px;
  max-width: 280px;
}

.schedule-sheet-table thead th {
  position: sticky;
  top: 0;
  z-index: 3;
  background: #f8fafc;
  padding: 6px 8px;
  text-align: center;
}
```
Keep `.schedule-sheet-idx-col` (`width: 38px !important; min-width: 38px !important; max-width: 38px;`) and `.slot-name-btn` (`min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`) intact.

- [ ] **Step 4: Update `app/routes/shows/manage/components/schedule-sheet.tsx`**

1. Imports: add `FaArchive`, `FaCog`, `FaCommentDots`, `FaTicketAlt`, `FaEdit`, `FaCheck` from `react-icons/fa`, and `DEFAULT_MESSAGE_TEMPLATE`, `renderGroupChatMessage` from `../utils/message-template`.
2. Update `ScheduleSheetProps`:
   - Replace `onDeleteShow?: () => void;` with `onArchiveShow?: () => void;`.
   - Add:
     - `onOpenSettings?: () => void;`
     - `onEditTicketLink?: (instance: ShowInstance) => void;`
     - `onCopyError?: (message: string) => void;`
     - `onMultiLinePaste?: (instanceId: string, existingSlot: ShowInstancePerformer | null, targetPosition: number, lines: string[]) => void;`
3. Track 2-second copied indicators in state:
   - `copiedMessageFor: string | null`
   - `copiedTicketFor: string | null`
   - Helper `copyToClipboard(text: string, onSuccess: () => void)` that checks `navigator.clipboard?.writeText`, awaits `writeText(text)`, calls `onSuccess()`, and on failure calls `onCopyError?.('Failed to copy to clipboard')`.
4. Toolbar:
   - Replace `Delete Show` button with:
     ```tsx
     {onArchiveShow && (
       <Button
         size="sm"
         variant="outline-warning"
         onClick={onArchiveShow}
         aria-label="Archive show"
         title="Archive show"
         className="d-inline-flex align-items-center gap-1"
       >
         <FaArchive aria-hidden="true" /> Archive Show
       </Button>
     )}
     ```
   - Add `Settings` button:
     ```tsx
     {onOpenSettings && (
       <Button
         size="sm"
         variant="outline-light"
         onClick={onOpenSettings}
         aria-label="Show settings"
         title="Show settings"
         className="d-inline-flex align-items-center gap-1"
       >
         <FaCog aria-hidden="true" /> Settings
       </Button>
     )}
     ```
5. Column headers (`<th>`):
   - Keep date display (`month`, `dateText`, `dayAndTime`) and delete-date button (`FaTrash`).
   - Add compact action row in the header for:
     - Copy Group Chat Message button: `aria-label={`Copy group chat message for ${dateText}`}`, `title="Copy group chat message"`, renders `<FaCheck />` when `copiedMessageFor === instance.id` else `<FaCommentDots />`.
     - If `instance.ticket_url`:
       - Copy Ticket Link button: `aria-label={`Copy ticket link for ${dateText}`}`, `title={`Copy ticket link: ${instance.ticket_url}`}`, renders `<FaCheck />` when `copiedTicketFor === instance.id` else `<FaTicketAlt />`.
       - Edit Ticket Link button: `aria-label={`Edit ticket link for ${dateText}`}`, `title="Edit ticket link"`, renders `<FaEdit />`, calls `onEditTicketLink?.(instance)`.
     - Else:
       - Add Ticket Link button: `aria-label={`Add ticket link for ${dateText}`}`, `title="Add ticket link"`, renders `<FaTicketAlt />`, calls `onEditTicketLink?.(instance)`.
6. Pass `onMultiLinePaste` to `LineupSlotCell`:
   ```tsx
   onMultiLinePaste={
     onMultiLinePaste
       ? (lines) =>
           onMultiLinePaste(
             col.instance.id,
             entry,
             entry ? entry.position : col.lineup.length,
             lines
           )
       : undefined
   }
   ```
7. Also in `columnData` runtime calculation, use `currentShow.default_performer_time || DEFAULT_PERFORMANCE_TIME` as the fallback when `p.performance_time` is unset.

- [ ] **Step 5: Run Jest tests and typecheck**

Run: `npm test -- --watchAll=false app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/app.css app/routes/shows/manage/components/schedule-sheet.tsx app/routes/shows/manage/components/__tests__/schedule-sheet.test.tsx
git commit -m "feat: update schedule sheet headers, toolbar, and content-fit column widths"
```

---

### Task 6: `ManageShow` Integration — Multi-Line Paste, Show Settings, Ticket Links, Default Time & Archive

**Complexity:** `judgment`
**Consumes:** `showsService` (Task 1), `ShowSettingsModal` (Task 3), `ScheduleSheet` new props (Task 5).
**Produces:** Full end-to-end integration in `app/routes/shows/manage/manage-shows.tsx`.

**Files:**
- Modify: `app/routes/shows/manage/manage-shows.tsx`
- Modify: `app/routes/shows/manage/__tests__/manage-shows.test.tsx`

- [ ] **Step 1: Write failing unit tests in `app/routes/shows/manage/__tests__/manage-shows.test.tsx`**

Add tests for:
1. `default_performer_time`: When `show.default_performer_time` is `'7m'`, adding a new performer slot or backup assigns `performance_time: '7m'` (instead of `'10m'`).
2. `ShowSettingsModal`: Clicking `Settings` opens the modal; saving updates `showsService.updateShow(show.id, { default_performer_time, message_template })` and updates local `show` state.
3. `handleMultiLinePaste`:
   - Pasting `['Alice', 'New Comic']` into an empty slot resolves `'Alice'` from `performersCatalog` and creates `'New Comic'` via `performerService.findOrCreatePerformerByName`, adding both sequentially with `show?.default_performer_time || DEFAULT_PERFORMANCE_TIME`.
   - Pasting `['Existing Active', 'New Comic']` where `'Existing Active'` is already active on that date skips `'Existing Active'`, adds `'New Comic'`, and displays a dismissible warning alert mentioning `'Existing Active'`.
   - Pasting into an occupied slot replaces that slot with the first valid performer and appends remaining valid performers.
4. Ticket link:
   - Creating a show date with a ticket URL passes `ticket_url` to `showsService.createShowInstance`.
   - Clicking Add/Edit Ticket Link opens the Ticket Link modal, validates invalid URLs (`not-a-url`), and on valid save calls `showsService.updateShowInstance(instance.id, { ticket_url })`.
5. `handleArchiveShow`: Clicking `Archive Show` confirms with `window.confirm`, calls `showsService.archiveShow(show.id)`, and navigates to the next active show or `/shows/producing`.

- [ ] **Step 2: Run Jest to verify new tests fail**

Run: `npm test -- --watchAll=false app/routes/shows/manage/__tests__/manage-shows.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement changes in `app/routes/shows/manage/manage-shows.tsx`**

1. Import `ShowSettingsModal` from `./components/show-settings-modal`.
2. Add state:
   - `showSettingsModal` (`boolean`)
   - `newInstanceTicketUrl` (`string`)
   - `editingTicketInstance` (`ShowInstance | null`)
   - `ticketUrlInput` (`string`)
   - `ticketUrlError` (`string | null`)
   - `isSavingTicketUrl` (`boolean`)
   - `pasteNotice` (`string | null`) — dismissible warning/info alert for skipped duplicate performers.
3. Compute `const defaultPerformerTime = show?.default_performer_time || DEFAULT_PERFORMANCE_TIME;` and use it in `handleSelectSlotPerformer`, `handleAddBackup`, and `handleMultiLinePaste` (replacing hardcoded `DEFAULT_PERFORMANCE_TIME`).
4. Implement `handleSaveSettings`:
   - Calls `showsService.updateShow(show.id, updates)`.
   - On error, sets `error` and throws/returns; on success, updates `show` and `allShows` and closes `showSettingsModal`.
5. Implement `handleMultiLinePaste(instanceId, existingSlot, _targetPosition, lines)`:
   - Deduplicate `lines` case-insensitively (`seen` set) and filter out performers whose `stageName` (case-insensitive) matches an active (non-backup, non-dropped) performer already on `instanceId`, collecting skipped names into `skippedNames`.
   - If `skippedNames.length > 0`, set `pasteNotice(\`Skipped already-scheduled performer(s): ${skippedNames.join(', ')}\`)`.
   - For each remaining name: find case-insensitive match in `performersCatalog` or call `performerService.findOrCreatePerformerByName(name, null)` and update `performersCatalog`.
   - If `existingSlot` is present, replace `existingSlot` with the first resolved performer (`updateShowInstancePerformer`) and append the rest via `addPerformerToShowInstance` starting at `getNextAppendPosition(currentEntries, true)`. If `existingSlot` is null, append all resolved performers starting at `getNextAppendPosition(currentEntries, true)`.
   - Apply optimistic state updates to `instancePerformers` and `bookingHistory` with rollback on failure.
6. Update `handleCreateInstance` to pass `ticket_url: newInstanceTicketUrl.trim() || undefined` and reset `newInstanceTicketUrl` to `''`. Add Ticket Link `<Form.Group>` to the Add Show Date modal.
7. Implement Ticket Link Edit Modal (`editingTicketInstance`):
   - Validates non-empty trimmed value with `new URL(trimmed)` requiring `protocol === 'http:' || protocol === 'https:'`.
   - Calls `showsService.updateShowInstance(editingTicketInstance.id, { ticket_url: trimmed || null })` and updates `instances`.
8. Replace `handleDeleteShow` with `handleArchiveShow`:
   - Confirms with `window.confirm(\`Archive "${show.title}"? You can restore or permanently delete it from Archived Shows.\`)`.
   - Calls `showsService.archiveShow(show.id)`.
   - Navigates to `remaining[0]` or `'/shows/producing'`.
9. Wire `onArchiveShow={handleArchiveShow}`, `onOpenSettings={() => setShowSettingsModal(true)}`, `onEditTicketLink={(inst) => { setEditingTicketInstance(inst); setTicketUrlInput(inst.ticket_url ?? ''); setTicketUrlError(null); }}`, `onCopyError={(msg) => setError(msg)}`, and `onMultiLinePaste={handleMultiLinePaste}` on `<ScheduleSheet />`.
10. Render `<ShowSettingsModal />`, the Ticket Link modal, and the dismissible `pasteNotice` `<Alert variant="warning" dismissible>` above `<ScheduleSheet />`.

- [ ] **Step 4: Run Jest tests and typecheck**

Run: `npm test -- --watchAll=false app/routes/shows/manage/__tests__/manage-shows.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/routes/shows/manage/manage-shows.tsx app/routes/shows/manage/__tests__/manage-shows.test.tsx
git commit -m "feat: integrate multi-line paste, show settings, ticket links, and archive in ManageShow"
```

---

### Task 7: `ShowsProducing` Archive & Archived Shows View

**Complexity:** `routine`
**Consumes:** `showsService.getShows`, `archiveShow`, `unarchiveShow`, `deleteShow` (Task 1).
**Produces:** Archive button on active cards + `Active Shows` / `Archived Shows` view with `Restore` and permanent `Delete` in `app/routes/shows/shows-producing.tsx`.

**Files:**
- Modify: `app/routes/shows/shows-producing.tsx`
- Modify: `app/routes/shows/__tests__/shows-producing.test.tsx`

- [ ] **Step 1: Write failing unit tests in `app/routes/shows/__tests__/shows-producing.test.tsx`**

Update/add tests for:
1. Active show cards render an `Archive ${show.title}` button (no `Delete ${show.title}` button on active cards).
2. Clicking `Archive ${show.title}`, confirming `window.confirm`, calls `showsService.archiveShow(show.id)` and removes the show from the active list.
3. Clicking the `Archived Shows` tab/toggle calls `showsService.getShows(activeOrg.id, { archivedOnly: true })` and renders archived show cards with `Restore` and `Delete` buttons.
4. Clicking `Restore` on an archived card calls `showsService.unarchiveShow(show.id)` and removes it from the archived list.
5. Clicking `Delete` on an archived card, confirming `window.confirm`, calls `showsService.deleteShow(show.id)` and removes it from the archived list.

- [ ] **Step 2: Run Jest to verify tests fail**

Run: `npm test -- --watchAll=false app/routes/shows/__tests__/shows-producing.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Update `app/routes/shows/shows-producing.tsx`**

1. Imports: `FaArchive`, `FaUndo`, `FaTrash` from `react-icons/fa`, and `Nav` from `react-bootstrap`.
2. Add `viewMode: 'active' | 'archived'` state (default `'active'`) and `archivedShows: Show[]` state.
3. Update `loadShows` (or `useEffect` on `[activeOrg?.id, viewMode]`):
   - When `viewMode === 'active'`, call `showsService.getShows(activeOrg?.id)` and set `shows`.
   - When `viewMode === 'archived'`, call `showsService.getShows(activeOrg?.id, { archivedOnly: true })` and set `archivedShows`.
4. Replace `handleDeleteShow` on active cards with `handleArchiveShow(e, show)`:
   - `e.stopPropagation();`
   - Confirm: `window.confirm(\`Archive "${show.title}"? You can restore or permanently delete it from Archived Shows.\`)`
   - Call `showsService.archiveShow(show.id)` and filter out of `shows`.
5. Add `handleRestoreShow(e, show)`:
   - `e.stopPropagation();`
   - Call `showsService.unarchiveShow(show.id)` and filter out of `archivedShows`.
6. Add `handlePermanentDeleteShow(e, show)`:
   - `e.stopPropagation();`
   - Confirm: `window.confirm(\`Permanently delete "${show.title}"? This will also delete all scheduled dates and lineups and cannot be undone.\`)`
   - Call `showsService.deleteShow(show.id)` and filter out of `archivedShows`.
7. Render `<Nav variant="tabs" activeKey={viewMode} onSelect={(k) => setViewMode((k as 'active' | 'archived') || 'active')} className="mb-4">` with `Active Shows` (`eventKey="active"`) and `Archived Shows` (`eventKey="archived"`).
8. Render active cards with `<FaArchive />` (`variant="outline-warning"`, `aria-label={`Archive ${show.title}`}`) and archived cards with `Restore` (`<FaUndo /> Restore`, `variant="outline-success"`) and `Delete` (`<FaTrash /> Delete`, `variant="outline-danger"`, `aria-label={`Delete ${show.title}`}`).

- [ ] **Step 4: Run Jest tests and typecheck**

Run: `npm test -- --watchAll=false app/routes/shows/__tests__/shows-producing.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/routes/shows/shows-producing.tsx app/routes/shows/__tests__/shows-producing.test.tsx
git commit -m "feat: replace active show delete with archive and add archived shows view"
```

---

### Task 8: Playwright E2E Tests & Full Regression Verification

**Complexity:** `judgment`
**Consumes:** Tasks 1–7.
**Produces:** Updated `e2e/shows-navigation.spec.ts` and `e2e/show-lifecycle.spec.ts`, new `e2e/show-ux-improvements.spec.ts`, and verified full test/typecheck pass.

**Files:**
- Modify: `e2e/shows-navigation.spec.ts`
- Modify: `e2e/show-lifecycle.spec.ts`
- Create: `e2e/show-ux-improvements.spec.ts`

- [ ] **Step 1: Update `e2e/shows-navigation.spec.ts`**

- Update tests that previously expected the `/shows` 2-card hub (`heading: 'Shows'`, `Producing`/`Performing` cards) to verify:
  - Logging in lands directly on `/shows/producing`.
  - Navigating to `/shows` and `/` redirects directly to `/shows/producing`.
  - `Shows` navbar dropdown still navigates to `/shows/performing`.

- [ ] **Step 2: Update `e2e/show-lifecycle.spec.ts`**

- Update the `Delete Show` / card `Delete` steps to:
  1. Click `Archive Show` in the `ScheduleSheet` toolbar (accepting confirm dialog).
  2. Switch to `Archived Shows` on `/shows/producing`, verify the archived show appears, and permanently delete it via `Delete` (accepting confirm dialog).
  3. On the second show card, archive it from the card's `Archive ...` button, then delete permanently from `Archived Shows`.

- [ ] **Step 3: Create `e2e/show-ux-improvements.spec.ts`**

Cover all 6 UX improvements end-to-end (with `test.afterAll` Supabase cleanup):
1. **Multi-line paste:** Paste 3 newline-separated performer names into a lineup cell via clipboard event / `navigator.clipboard`, verify 3 separate performer cells are created and persist after reload.
2. **Show settings & copy message:** Open `Settings`, set default performer time to `7m` and template to `Lineup for [Show] on [Date] - [TicketLink]`, save; add a new performer and verify `7m` is assigned; click `Copy group chat message` on the date header and verify clipboard contents (granting clipboard permissions in browser context).
3. **Ticket link:** Add a ticket link to a show date, copy it to clipboard, edit it, and verify persistence after reload.
4. **Column width:** With 1–2 show dates on a `1280x900` viewport, measure the date `<th>` bounding box width and assert `width >= 170 && width <= 280`.
5. **Archive & Restore:** Archive a show, open `Archived Shows`, restore it, verify it returns to `Active Shows`.

- [ ] **Step 4: Run full Jest suite, typecheck, and lint**

Run: `npm test -- --watchAll=false && npm run typecheck && npm run lint`
Expected: All Jest suites pass, `typecheck` passes, `lint` passes. (Run `npm run test:e2e` if local Supabase + E2E server are configured in the environment; otherwise document E2E run status clearly.)

- [ ] **Step 5: Commit**

```bash
git add e2e/shows-navigation.spec.ts e2e/show-lifecycle.spec.ts e2e/show-ux-improvements.spec.ts
git commit -m "test: update and add Playwright E2E tests for UX improvements"
```
