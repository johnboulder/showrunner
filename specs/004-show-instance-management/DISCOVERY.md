# Feature 004: Show Instance Management - Discovery Results

**Date**: 2026-02-22  
**Tasks Completed**: 1.1, 1.2

---

## TASK 1.1: Current Lineup Persistence Flow

### Component Architecture

**Frontend Component**: [app/routes/shows/manage/manage-shows.tsx](app/routes/shows/manage/manage-shows.tsx)
- State management:
  - `instancePerformers: Record<string, ShowInstancePerformer[]>` - Stores performers by instance ID
  - `dirtyInstances: Set<string>` - Tracks which instances have unsaved changes
  - `savingInstances: Set<string>` - Tracks save operations in progress

### Data Flow

#### Load Flow
1. `loadShowAndInstances()` fetches show and instances in parallel
2. `loadPerformersForInstances()` fetches performers for each instance
3. `showsService.getShowInstancePerformers(instanceId)` returns performers with joined profile data
4. Query: `ORDER BY created_at ASC`

#### Save Flow
1. User clicks save on a show instance card
2. `handleInstanceSave(instanceId)` is called
3. For each performer in the list:
   - If new (has `_tempName` field), call `performerService.findOrCreatePerformerByName(name)`
   - If performer doesn't exist in DB, call `showsService.addPerformerToShowInstance(performerData)`
   - If existing, skip (already linked)
4. For each existing performer NOT in the current list:
   - Call `showsService.removePerformerFromShowInstance(id)`
5. Reload performers from DB to sync state

### Service Layer

**Shows Service**: [app/services/shows-service.ts](app/services/shows-service.ts)

Key methods:
```typescript
getShowInstancePerformers(showInstanceId: string)
  // Returns: ShowInstancePerformer[] with joined performer_profile data
  // Order: created_at ASC

addPerformerToShowInstance(performerData: CreateShowInstancePerformerData)
  // Inserts into show_instance_performers table

removePerformerFromShowInstance(id: string)
  // Deletes from show_instance_performers table
```

**Performer Service**: [app/services/performer-service.ts](app/services/performer-service.ts)

Key methods:
```typescript
findOrCreatePerformerByName(name: string, userId?: string)
  // Searches for existing performer by normalized name
  // Creates new performer_profiles record if not found
  // Returns: PerformerProfile
```

### Database Tables

**Table**: `performer_profiles`
- Stores performer details (stage_name, bio, specialties, etc.)
- Scoped by `user_id`
- Schema: [supabase/migrations/20251010010000_performer_profiles.sql](supabase/migrations/20251010010000_performer_profiles.sql)

**Table**: `show_instance_performers` (junction table)
- Links performers to show instances
- Schema: [supabase/migrations/20251226000000_show_instance_performers.sql](supabase/migrations/20251226000000_show_instance_performers.sql)

Columns:
- `id` (UUID, PK)
- `show_instance_id` (FK → show_instances)
- `performer_id` (FK → performer_profiles)
- `performance_role` (TEXT, nullable)
- `booking_status` (TEXT, default 'pending')
- `payment_amount`, `payment_currency`, `payment_status`
- `set_duration_minutes` (INTEGER, nullable)
- `notes` (TEXT, nullable)
- `invited_at`, `confirmed_at`, `cancelled_at` (timestamps)
- `created_at`, `updated_at` (timestamps)
- **UNIQUE constraint**: `(show_instance_id, performer_id)`

### RLS Policies

From [supabase/migrations/20251226000000_show_instance_performers.sql](supabase/migrations/20251226000000_show_instance_performers.sql#L54-L79):

1. **Users view performers for own show instances**
   - Scope: `show_instances.user_id = auth.uid()`

2. **Users manage performers for own show instances**
   - Scope: `show_instances.user_id = auth.uid()`

3. **Performers view own bookings**
   - Scope: `performer_profiles.user_id = auth.uid()`

4. **Admins manage all performer bookings**
   - Scope: `user_has_role_or_higher('admin')`

### Ownership Constraint

Data is scoped by `user_id` on the `show_instances` table. When querying `show_instance_performers`, RLS policies check that the associated `show_instance` belongs to the current user.

---

## TASK 1.2: Lineup Storage Strategy

### Current Implementation

**Ordering Method**: Implicit via `created_at` timestamp
- Query: `ORDER BY created_at ASC`
- First performer added = first in lineup
- Last performer added = last in lineup

### Problem

**No reordering support**: Users cannot change the order of performers after they're added. The order is permanently determined by creation time.

### Decision

**Add `position` column to `show_instance_performers` table**

Rationale:
- Enables drag-and-drop reordering
- Maintains explicit ordering independent of creation time
- Allows performers to be reordered without recreating records

Implementation:
- Add `position INTEGER` column
- Default to `created_at` order for existing records
- Update query to `ORDER BY position ASC`
- On save, update `position` for all performers in the lineup

### Migration Required

Create migration: `supabase/migrations/202602XX000000_add_performer_position.sql`

```sql
-- Add position column to show_instance_performers
ALTER TABLE public.show_instance_performers
ADD COLUMN position INTEGER;

-- Backfill position based on created_at order
WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY show_instance_id ORDER BY created_at ASC) - 1 AS pos
  FROM public.show_instance_performers
)
UPDATE public.show_instance_performers
SET position = numbered.pos
FROM numbered
WHERE public.show_instance_performers.id = numbered.id;

-- Make position NOT NULL after backfill
ALTER TABLE public.show_instance_performers
ALTER COLUMN position SET NOT NULL;

-- Add index for ordering queries
CREATE INDEX idx_show_instance_performers_position
ON public.show_instance_performers(show_instance_id, position);
```

### Query Strategy Update

**Before**:
```typescript
.select('...')
.eq('show_instance_id', showInstanceId)
.order('created_at', { ascending: true });
```

**After**:
```typescript
.select('...')
.eq('show_instance_id', showInstanceId)
.order('position', { ascending: true });
```

---

## Key Findings Summary

### ✅ What Works
- Performer lookup and reuse is functional via `findOrCreatePerformerByName()`
- RLS policies correctly scope data by user
- Save flow correctly adds/removes performers
- Junction table architecture is sound

### ❌ Current Limitations
1. **No position column** - ordering cannot be changed by user
2. **No normalization** - case-sensitive and whitespace-sensitive matching
3. **No inline validation** - performers can be added with empty names
4. **No drag-and-drop** - UI doesn't support reordering

### 🔧 Implementation Needs

**Phase 2 (Backend)**:
- Add `position` column migration
- Implement normalization in `findOrCreatePerformerByName()`
- Add input validation for empty/whitespace names
- Update save logic to persist `position` values

**Phase 3 (Frontend)**:
- Keep UI in-place (already inline, no modals needed)
- Add drag-and-drop library (e.g., `dnd-kit` or `react-beautiful-dnd`)
- Add optimistic updates with rollback on error
- Add keyboard fallback for reordering (move up/down buttons)

---

## Next Steps

**Ready to implement**:
1. TASK 2.1: Implement performer lookup and reuse (normalization)
2. TASK 2.2: Persist lineup updates with order (add migration + update save logic)
3. TASK 2.3: Validate performer input and normalize

**Dependencies resolved**: All discovery complete, implementation can proceed.
