# Service Contracts: Route Definitions

**Feature**: 006-org-producer-roles
**File**: `app/routes.ts` (MODIFIED)

## Updated Routes

```typescript
import { type RouteConfig, route, index } from '@react-router/dev/routes';

export default [
  index('routes/_index.tsx'),
  route('/login', 'routes/login.tsx'),
  route('/auth/verify', 'routes/auth/verify.tsx'),
  route('/auth/callback', 'routes/auth/callback.tsx'),
  route('/auth/reset-password', 'routes/auth/reset-password.tsx'),

  // UPDATED: /shows is now a landing page with Producing/Performing cards
  route('/shows', 'routes/shows/shows.tsx'),
  // NEW: Producing view (migrated current /shows functionality)
  route('/shows/producing', 'routes/shows/shows-producing.tsx'),
  // NEW: Performing placeholder
  route('/shows/performing', 'routes/shows/shows-performing.tsx'),
  // KEPT: Show instance management (unchanged path)
  route('/shows/:showId/manage', 'routes/shows/manage/manage-shows.tsx'),

  // NEW: Organization management routes
  route('/org/:orgId/settings', 'routes/org/org-settings.tsx'),
  route('/org/:orgId/members', 'routes/org/org-members.tsx'),

  // NEW: Invitation acceptance
  route('/invite/:token', 'routes/invite/accept-invite.tsx'),

  route('/profile', 'routes/profile.tsx'),
  route('/role-demo', 'routes/role-demo.tsx'),
  route('/admin/users', 'routes/admin/users.tsx'),
] satisfies RouteConfig;
```

## Route Behavior

| Route | Access | Behavior |
|-------|--------|----------|
| /shows | Any authenticated user | Landing page with "Producing" and "Performing" cards |
| /shows/producing | Users with org membership | Current shows list, filtered to active org |
| /shows/performing | Users with performer role | Placeholder "Coming Soon" page |
| /shows/:showId/manage | Org members for show's org | Existing instance management (unchanged) |
| /org/:orgId/settings | producer-admin of org | Org name, description, archive |
| /org/:orgId/members | producer-admin of org | Member list, role changes, remove |
| /invite/:token | Any authenticated user | Accept invitation flow |
