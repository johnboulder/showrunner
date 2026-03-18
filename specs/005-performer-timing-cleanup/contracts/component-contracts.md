# Component Contracts: Show Instance Performer Timing & Page Cleanup

**Feature**: 005-performer-timing-cleanup  
**Phase**: 1 — Design  
**Date**: 2026-03-18

> This is a frontend-only feature with no external API surface. Contracts are documented as TypeScript component prop interfaces and utility function signatures.

---

## Utility Functions

### `parsePerformanceTime(value: string): number`
**Location**: `app/routes/shows/manage/utils/performance-time.ts`

```typescript
/**
 * Parses a performance time string into total minutes.
 * Returns 0 for invalid input.
 *
 * Valid formats: "{positive integer}m" | "{positive integer}h"
 * Examples: "8m" → 8, "1h" → 60, "abc" → 0, "" → 0
 */
export function parsePerformanceTime(value: string): number
```

**Contract**:
- Input: any string
- Output: non-negative integer (minutes)
- No side effects
- Never throws

---

### `formatTotalRuntime(totalMinutes: number): string`
**Location**: `app/routes/shows/manage/utils/performance-time.ts`

```typescript
/**
 * Formats a total minutes count into a human-readable runtime string.
 *
 * 0 → "0h"
 * 8 → "8m"
 * 60 → "1h"
 * 90 → "1h 30m"
 */
export function formatTotalRuntime(totalMinutes: number): string
```

**Contract**:
- Input: non-negative integer
- Output: one of `"0h"`, `"{n}m"`, `"{n}h"`, `"{n}h {m}m"`
- No side effects
- Never throws

---

## Component Prop Interfaces

### `EditableList` (modified)
**Location**: `app/routes/shows/manage/components/editable-list.tsx`

```typescript
interface EditableListProps {
  /** Ordered array of performer display names */
  items: string[];
  /** Parallel array of performance time strings (e.g., "8m", "1h"). Same length as items. */
  times: string[];
  /** Called when the items array changes (add/remove/reorder/rename) */
  onChange: (items: string[]) => void;
  /** Called when any time value changes */
  onTimesChange: (times: string[]) => void;
  /** Called when dirty state changes (items or times differ from saved) */
  onDirtyStateChange: (isDirty: boolean) => void;
}
```

**Invariants**:
- `times.length === items.length` always
- When `items` gains a new entry, `times` gains `"8m"` for that entry
- When `items` loses an entry, the corresponding `times` entry is removed

---

### `ShowInstanceCard` (modified)
**Location**: `app/routes/shows/manage/components/show-instance-card.tsx`

```typescript
interface ShowInstanceCardProps {
  instance: ShowInstance;
  /** Ordered list of performer display names */
  listItems: string[];
  /** Parallel list of performance time strings */
  listTimes: string[];
  onListItemsChange: (items: string[]) => void;
  onListTimesChange: (times: string[]) => void;
  isDirty: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  isSaving: boolean;
  onSave: () => void;
  /** Called when user clicks "Discard Changes" */
  onDiscard: () => void;
  onDelete: (instanceId: string) => void;
}
```

**Button visibility rule**:
- When `isDirty === false`: neither Save nor Discard is shown
- When `isDirty === true`: both "Save Changes" and "Discard Changes" are shown side-by-side

---

## Data Flow Diagram

```
manage-shows.tsx
  ├── instancePerformers: Record<string, ShowInstancePerformer[]>  (live state)
  ├── savedInstancePerformers: (snapshot)
  ├── dirtyInstances: Set<string>
  │
  └── ShowInstanceCard (per instance)
        ├── listItems = performers[instanceId].map(p => name)
        ├── listTimes = performers[instanceId].map(p => p.performance_time ?? '8m')
        ├── onListItemsChange → handleInstanceListChange(instanceId, items)
        ├── onListTimesChange → handleInstanceTimesChange(instanceId, times)
        ├── onSave → handleInstanceSave(instanceId)
        ├── onDiscard → handleDiscard(instanceId)
        └── EditableList
              ├── items
              ├── times
              ├── onChange → onListItemsChange
              └── onTimesChange → onListTimesChange
```

---

## Database Migration Contract

**File**: `supabase/migrations/20260318020000_add_performance_time.sql`

```sql
ALTER TABLE public.show_instance_performers
  ADD COLUMN IF NOT EXISTS performance_time TEXT DEFAULT '8m';
```

**Guarantees**:
- Idempotent (`IF NOT EXISTS`)
- Non-destructive (additive change only)
- Existing rows default to `'8m'`
- No RLS changes needed (column follows existing table policies)
