# Data Model: Show Instance Performer Timing & Page Cleanup

**Feature**: 005-performer-timing-cleanup  
**Phase**: 1 — Design  
**Date**: 2026-03-18

---

## Entities Modified

### ShowInstancePerformer (modified)

Represents a performer booked for a specific show instance.

| Field | Type | Source | Notes |
|-------|------|--------|-------|
| `id` | `string` (UUID) | DB | Primary key |
| `show_instance_id` | `string` (UUID) | DB | FK → show_instances |
| `performer_id` | `string` (UUID) | DB | FK → performer_profiles |
| `position` | `number` | DB | Order in lineup (0-based) |
| `performance_role` | `string \| undefined` | DB | Optional role label |
| `booking_status` | `'pending' \| 'confirmed' \| 'cancelled'` | DB | Booking state |
| `payment_amount` | `number \| undefined` | DB | Optional payment |
| `payment_currency` | `string` | DB | Default `'USD'` |
| `payment_status` | `'unpaid' \| 'paid'` | DB | Payment state |
| `set_duration_minutes` | `number \| undefined` | DB | Legacy numeric field (retained, unused in UI) |
| **`performance_time`** | **`string \| undefined`** | **DB (NEW)** | **Format: `{n}m` or `{n}h`. E.g. `"8m"`, `"1h"`. Default `'8m'`** |
| `notes` | `string \| undefined` | DB | Optional notes |
| `invited_at` | `string` (ISO) | DB | |
| `confirmed_at` | `string \| undefined` | DB | |
| `cancelled_at` | `string \| undefined` | DB | |
| `created_at` | `string` (ISO) | DB | |
| `updated_at` | `string` (ISO) | DB | |
| `performer_profile` | `PerformerProfile \| undefined` | Join | Stage name, etc. |

### CreateShowInstancePerformerData (modified)

Used when inserting a new row.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `show_instance_id` | `string` | ✅ | |
| `performer_id` | `string` | ✅ | |
| `position` | `number` | ✅ | |
| `booking_status` | `'pending' \| 'confirmed' \| 'cancelled'` | ✅ | |
| `payment_currency` | `string` | ✅ | Default `'USD'` |
| `payment_status` | `'unpaid' \| 'paid'` | ✅ | |
| **`performance_time`** | **`string`** | **Optional** | **Default `'8m'` on insert** |

---

## New Utility Types

### ParsedPerformanceTime

Internal only — result of parsing a time string.

```typescript
interface ParsedPerformanceTime {
  valid: boolean;
  minutes: number; // 0 if invalid
}
```

---

## New Pure Functions

Located in `app/routes/shows/manage/utils/performance-time.ts`.

### parsePerformanceTime(value: string): number

| Input | Output | Notes |
|-------|--------|-------|
| `"8m"` | `8` | Basic minutes |
| `"45m"` | `45` | |
| `"1h"` | `60` | Hours converted |
| `"2h"` | `120` | |
| `""` | `0` | Empty string |
| `"abc"` | `0` | Invalid format |
| `"5x"` | `0` | Unknown unit |
| `"0m"` | `0` | Zero value |
| `"1.5h"` | `0` | Fractional rejected |
| `"-5m"` | `0` | Negative rejected |

**Validation rules**:
- Must match `/^\d+[mh]$/`
- Integer only (no decimals)
- Positive (0 treated as valid but contributes 0 to total)

### formatTotalRuntime(totalMinutes: number): string

| Input | Output |
|-------|--------|
| `0` | `"0h"` |
| `8` | `"8m"` |
| `30` | `"30m"` |
| `59` | `"59m"` |
| `60` | `"1h"` |
| `90` | `"1h 30m"` |
| `120` | `"2h"` |
| `125` | `"2h 5m"` |

**Normalization rules**:
- `0` → `"0h"` (spec-mandated special case)
- < 60 → `"{n}m"`
- exactly divisible by 60 → `"{n}h"`
- otherwise → `"{h}h {m}m"`

---

## Database Schema Change

### Migration: `supabase/migrations/20260318020000_add_performance_time.sql`

```sql
-- Add performance_time column to show_instance_performers
-- Stores performer time as a string (e.g., '8m', '1h') matching display format

ALTER TABLE public.show_instance_performers
  ADD COLUMN IF NOT EXISTS performance_time TEXT DEFAULT '8m';
```

**Effect**: All existing rows get `'8m'` as the default value. The column is nullable at the DB level but defaults to `'8m'`.

---

## State Transitions (manage-shows.tsx)

### Performer time edit flow

```
User types new time in EditableList
  → onTimesChange(newTimes) [EditableList prop]
    → ShowInstanceCard forwards to onListTimesChange
      → manage-shows updates instancePerformers[instanceId][i].performance_time
        → isDirty becomes true
          → "Save Changes" + "Discard Changes" both appear
```

### Discard flow

```
User clicks "Discard Changes"
  → onDiscard() [ShowInstanceCard prop]
    → manage-shows: setInstancePerformers(prev => ({ ...prev, [instanceId]: savedInstancePerformers[instanceId] }))
    → manage-shows: remove instanceId from dirtyInstances
      → buttons disappear, card shows saved state
```

### Save flow (additions to existing)

```
User clicks "Save Changes"
  → handleInstanceSave(instanceId)
    → for new performers: addPerformerToShowInstance({ ..., performance_time: from times array })
    → for existing performers with changed time: updateShowInstancePerformer(id, { performance_time })
    → after reload: setSavedInstancePerformers(prev => ({ ...prev, [instanceId]: reloaded }))
```

---

## Removed Entities

The following entities are deleted entirely with their pages:

| Entity | File | Reason |
|--------|------|--------|
| `CalendarEvent` | `app/services/calendar-service.ts` | Only used by schedule.tsx |
| `Contact` | `app/services/contacts-service.ts` | Only used by contacts.tsx |
| `CalendarEventCard` component | `app/components/calendar-event-card.tsx` | Only used by schedule.tsx |
| `PerformerProfileCard` component | `app/components/performer-profile-card.tsx` | Only used by performers.tsx |
| `ContactCard` component | `app/components/contact-card.tsx` | Only used by contacts.tsx |
