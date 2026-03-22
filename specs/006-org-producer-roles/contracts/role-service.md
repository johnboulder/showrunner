# Service Contracts: Updated Role Service

**Feature**: 006-org-producer-roles
**Service**: `app/services/role-service.ts` (MODIFIED)

## Type Changes

```typescript
// UPDATED: Remove 'producer' from global roles
export type GlobalRole = 'admin' | 'moderator' | 'performer';

// NEW: Org-scoped role type
export type OrgRole = 'producer-admin' | 'producer-user';

// KEPT for backward compatibility but narrowed
export type Role = GlobalRole | OrgRole;

// NEW: Represents a user's complete role set
export interface UserRoleSet {
  globalRoles: GlobalRole[];        // From user_roles table
  orgMemberships: {                 // From organization_members table
    orgId: string;
    orgName: string;
    role: OrgRole;
  }[];
  isProducer: boolean;              // True if any org membership exists
  isPerformer: boolean;             // True if 'performer' in globalRoles
  isAdmin: boolean;                 // True if 'admin' in globalRoles
  isModerator: boolean;             // True if 'moderator' in globalRoles
}
```

## New/Changed Methods

```typescript
// UPDATED: Returns full role set instead of single role
getUserRoles(userId?: string): Promise<UserRoleSet>

// NEW: Check if user has a specific role in a specific organization
hasOrgRole(orgId: string, role: OrgRole, userId?: string): Promise<boolean>

// NEW: Check if user is a member of an organization (any role)
isOrgMember(orgId: string, userId?: string): Promise<boolean>

// NEW: Check if user is producer-admin of an organization
isOrgAdmin(orgId: string, userId?: string): Promise<boolean>

// KEPT: Still works for global roles
hasPermission(permission: Permission, userId?: string): Promise<boolean>

// KEPT: Still works for global role hierarchy
hasRoleOrHigher(userRole: GlobalRole, requiredRole: GlobalRole): boolean
```

## Removed Methods

```typescript
// getUserRole() — replaced by getUserRoles() (plural, returns full set)
```
