# Service Contracts: Updated Shows Service

**Feature**: 006-org-producer-roles
**Service**: `app/services/shows-service.ts` (MODIFIED)

## Type Changes

```typescript
// UPDATED: Shows now reference org instead of user
export interface Show {
  id: string;
  org_id: string;          // NEW: replaces user_id
  created_by: string;      // RENAMED: from user_id
  title: string;
  description?: string;
  created_at: string;
  updated_at: string;
  // Joined org data (optional)
  organization?: {
    id: string;
    name: string;
  };
}

// UPDATED: Show instances reference created_by instead of user_id
export interface ShowInstance {
  id: string;
  show_id: string;
  created_by: string;      // RENAMED: from user_id
  show_date: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  performers?: ShowInstancePerformer[];
}
```

## Changed Methods

```typescript
// UPDATED: Now accepts orgId to scope shows to an organization
getShows(orgId: string): Promise<{ data: Show[] | null; error: any }>

// UPDATED: Creates show for an organization (requires org membership)
createShow(data: CreateShowData & { org_id: string }): Promise<{ data: Show | null; error: any }>
```

## Unchanged Methods

All other methods (getShowInstances, createShowInstance, etc.) remain the same — they operate on IDs and RLS enforces org-scoped access.
