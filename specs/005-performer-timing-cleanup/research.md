# Research: Show Instance Performer Timing & Page Cleanup

**Feature**: 005-performer-timing-cleanup  
**Phase**: 0 — Codebase exploration and design decisions  
**Date**: 2026-03-18

---

## 1. Pages to Remove

### Finding
Three routes are fully self-contained and have no cross-dependency with the show management feature:

| File | Route | Nav Label | Notes |
|------|-------|-----------|-------|
| `app/routes/schedule.tsx` | `/schedule` | "Schedule" | Uses `calendarService`, `CalendarEventCard`, `useRole`/`PERMISSIONS` |
| `app/routes/contacts.tsx` | `/contacts` | "Contacts" | Minimal — just a `ProtectedRoute` wrapper |
| `app/routes/performers.tsx` | `/performers` | "Performers" | Uses `performerService`, `PerformerProfileCard`, `useRole`/`PERMISSIONS` |

### Decision
Delete all three route files. Delete their entries from `app/routes.ts` and their nav links from `app/components/nav-bar.tsx`.

---

## 2. Cascade Deletion — Services and Components

### Finding
After removing the three pages, the following become entirely unused:

| Asset | Only Consumer | Safe to Delete? |
|-------|--------------|-----------------|
| `app/services/calendar-service.ts` | `schedule.tsx` | ✅ Yes |
| `app/services/contacts-service.ts` | `contacts.tsx` | ✅ Yes |
| `app/components/calendar-event-card.tsx` | `schedule.tsx` | ✅ Yes |
| `app/components/performer-profile-card.tsx` | `performers.tsx` | ✅ Yes |
| `app/components/contact-card.tsx` | `contacts.tsx` (and its test) | ✅ Yes |

**Grep confirmation**: No other file in `app/routes/shows/`, `app/services/shows-service.ts`, `app/contexts/`, or `app/components/nav-bar.tsx` imports these.

### Tests to delete
| Test File | Reason |
|-----------|--------|
| `app/services/__tests__/calendar-service.test.ts` | Service being deleted |
| `app/services/__tests__/contacts-service.test.ts` | Service being deleted |
| `app/components/__tests__/calendar-event-card.test.tsx` | Component being deleted |
| `app/components/__tests__/performer-profile-card.test.tsx` | Component being deleted |
| `app/components/__tests__/contact-card.test.tsx` | Component being deleted |
| `app/routes/__tests__/schedule.test.tsx` (if exists) | Route deleted |
| `app/routes/__tests__/contacts.test.tsx` (if exists) | Route deleted |
| `app/routes/__tests__/performers.test.tsx` (if exists) | Route deleted |

### Decision
Delete all orphaned assets and their test files. `performerService` itself (`app/services/performer-service.ts`) is **retained** — it is used by `manage-shows.tsx` for `findOrCreatePerformerByName`.

---

## 3. performance_time Field — Storage Format

### Finding
- `show_instance_performers` table currently has: `id`, `show_instance_id`, `performer_id`, `performance_role`, `booking_status`, `payment_amount`, `payment_currency`, `payment_status`, `set_duration_minutes`, `notes`, timing fields, `position`.
- No `performance_time` column exists yet.
- `set_duration_minutes INTEGER` is the current numeric duration field — it is unused in the UI.
- The spec requires storing `performance_time` as a string (e.g., `"8m"`, `"1h"`), consistent with display format.

### Decision
- **Decision**: Add `performance_time TEXT DEFAULT '8m'` column to `show_instance_performers`.
- **Rationale**: String storage matches the display format exactly, avoids lossy conversion between `"1h"` and `60` (minutes), and simplifies round-tripping from DB → UI → DB. The existing `set_duration_minutes` column is left in place (migration would be destructive); the new string field is the source of truth for display.
- **Alternatives considered**: Storing as integer minutes — rejected because it requires a format parser on read AND write, and `"1h30m"` would be stored but then re-normalized on read, adding complexity.

---

## 4. Time Format Parsing & Normalization

### Finding
The spec defines:
- Input format: `{positive integer}{unit}` where unit ∈ {`m`, `h`}
- Normalization: `90m` → `1h 30m`; `60m` → `1h`; values < 60 display as `{n}m`
- Total runtime `0h` when no performers
- New performer defaults to `8m`

### Decision
Implement two pure utility functions (testable in isolation):

```typescript
// Returns total minutes (0 for invalid input)
function parsePerformanceTime(value: string): number

// Returns normalized display string ("0h", "30m", "1h", "1h 30m")
function formatTotalRuntime(totalMinutes: number): string
```

**Edge cases handled**:
- Invalid format (e.g., `abc`, `5x`, empty string) → `parsePerformanceTime` returns `0`; the input reverts to `"8m"` on blur
- Empty string → treated as `0` for total calculation; field reverts to `"8m"` when focus leaves
- Values over 60m → normalized (e.g., `90m` → `"1h 30m"`)
- Integer-only restriction: fractional input (e.g., `1.5h`) is rejected

**Rationale**: Pure functions are trivially testable with Jest, decoupled from React component lifecycle, and can be placed in `app/routes/shows/manage/utils/performance-time.ts`.

---

## 5. EditableList Component Refactor Strategy

### Finding
Current `EditableList` props:
- `items: string[]` — list of performer name strings
- `onChange: (items: string[]) => void`
- `onDirtyStateChange: (isDirty: boolean) => void`

The spec requires per-item time inputs and a total display at the bottom.

### Decision
**Refactor `EditableList` to accept parallel time data via two new props**:

```typescript
interface EditableListProps {
  items: string[];          // existing: performer names
  times: string[];          // NEW: parallel array of performance_time values
  onChange: (items: string[]) => void;         // existing
  onTimesChange: (times: string[]) => void;    // NEW
  onDirtyStateChange: (isDirty: boolean) => void; // existing
}
```

**Rationale**: 
- Parallel arrays keep data shapes consistent with how `manage-shows.tsx` already separates concerns (names vs. performer objects).
- A `{name, time}[]` object approach would require larger refactors to `handleInstanceListChange` and its callers.
- The parent (`ShowInstanceCard`) already owns the lifecycle; `EditableList` remains a pure controlled component.

**Alternatives considered**:
- `{name: string, time: string}[]` items array — requires broader refactor of all `items` consumers in manage-shows.
- Inlining time state into EditableList — rejected because `manage-shows.tsx` needs to track times for save/discard/dirty detection.

---

## 6. ShowInstanceCard — Discard Changes Button

### Finding
Current `ShowInstanceCard` props:
```typescript
interface ShowInstanceCardProps {
  instance: ShowInstance;
  listItems: string[];
  onListItemsChange: (items: string[]) => void;
  isDirty: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  isSaving: boolean;
  onSave: () => void;
  onDelete: (instanceId: string) => void;
}
```

Save button currently shown when `isDirty`. No Discard button.

### Decision
Add these props to `ShowInstanceCard`:
- `listTimes: string[]` — parallel to `listItems`, the performance_time values
- `onListTimesChange: (times: string[]) => void` — propagates time changes up
- `onDiscard: () => void` — triggered by Discard Changes button

**UI**: Both "Save Changes" and "Discard Changes" buttons appear side-by-side when `isDirty`.

---

## 7. manage-shows.tsx — Discard Handler

### Finding
The component already maintains:
- `instancePerformers: Record<string, ShowInstancePerformer[]>` — live (possibly dirty) state
- `savedInstancePerformers: Record<string, ShowInstancePerformer[]>` — snapshot after last save/load

### Decision
Implement `handleDiscard(instanceId: string)`:
```typescript
const handleDiscard = (instanceId: string) => {
  const saved = savedInstancePerformers[instanceId] || [];
  setInstancePerformers(prev => ({ ...prev, [instanceId]: saved }));
  setDirtyInstances(prev => {
    const newSet = new Set(prev);
    newSet.delete(instanceId);
    return newSet;
  });
};
```

**Rationale**: The `savedInstancePerformers` snapshot is already maintained by the save handler and the initial load. No new state is needed; discard simply reapplies the snapshot.

---

## 8. performance_time in manage-shows.tsx Save Flow

### Finding
The save handler in `manage-shows.tsx` currently manages position updates via `updateShowInstancePerformer(id, { position })`. It will need to also pass `performance_time` for each performer.

### Decision
- `handleInstanceListChange` will accept a parallel `times: string[]` parameter (or times will be managed separately through `handleInstanceTimesChange`).
- On save, `performance_time` will be included in both `addPerformerToShowInstance` and `updateShowInstancePerformer` calls.
- The `ShowInstancePerformer` interface and `CreateShowInstancePerformerData` in `shows-service.ts` will gain `performance_time?: string`.

---

## 9. New Performer Default Time

### Finding
In `handleInstanceListChange`, when a new performer is added (no existing match found), a temporary object is created with `_tempName`. There is no `performance_time` in this object yet.

### Decision
When `handleInstanceListChange` creates a new temporary performer object, set `performance_time: '8m'` (or use the time from the parallel times array if already provided). The `times` array passed in will be pre-populated with `'8m'` for new entries by `ShowInstanceCard` (or `EditableList`).

---

## 10. Database Migration

### Finding
Latest migration: `20260318010000_performer_profiles_rls_producer_insert.sql`  
No `performance_time` column exists in `show_instance_performers`.

### Decision
Create migration `20260318020000_add_performance_time.sql`:
```sql
ALTER TABLE public.show_instance_performers 
ADD COLUMN IF NOT EXISTS performance_time TEXT DEFAULT '8m';
```

**Rationale**: `DEFAULT '8m'` ensures existing rows get a sensible value. `IF NOT EXISTS` makes the migration idempotent.

---

## 11. Test Strategy

### Constitution mandate: TDD, 100% unit coverage

Each change generates corresponding unit tests written first:

| Change | Test Location | Test Type |
|--------|--------------|-----------|
| `parsePerformanceTime()` | `app/routes/shows/manage/utils/__tests__/performance-time.test.ts` | Unit (pure fn) |
| `formatTotalRuntime()` | Same file | Unit (pure fn) |
| `EditableList` time props | `app/routes/shows/manage/components/__tests__/editable-list.test.tsx` | RTL component |
| `ShowInstanceCard` Discard button | `app/routes/shows/manage/components/__tests__/show-instance-card.test.tsx` | RTL component |
| `manage-shows.tsx` discard handler | `app/routes/shows/manage/__tests__/manage-shows-user-event.test.tsx` | RTL user-event |
| `shows-service.ts` performance_time field | `app/services/__tests__/shows-service.test.ts` | Unit (mocked Supabase) |
| Page removal (nav-bar) | `app/components/__tests__/nav-bar.test.tsx` | RTL component |
