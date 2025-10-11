# API Contracts: Role Service

**Feature**: Fine-Grained Authorization & User Management  
**Service**: Role Management  
**Date**: 2025-10-10

## Interface Definition

### Service: RoleService

```typescript
export interface RoleService {
  // Role management
  getUserRole(userId: string): Promise<UserRole>;
  assignRole(userId: string, role: Role, assignedBy: string, notes?: string): Promise<void>;
  removeRole(userId: string, role: Role, removedBy: string, reason?: string): Promise<void>;
  
  // Permission checking
  hasPermission(userId: string, permission: Permission): Promise<boolean>;
  canAccessShow(userId: string, showId: string): Promise<boolean>;
  canManageUser(actorId: string, targetUserId: string): Promise<boolean>;
  
  // User listing with role filtering
  getUsersByRole(role: Role, requesterId: string): Promise<UserWithRole[]>;
  getAllUsers(requesterId: string): Promise<UserWithRole[]>;
  
  // Audit trail
  getRoleHistory(userId: string, requesterId: string): Promise<RoleAuditEntry[]>;
}
```

## Type Definitions

```typescript
export type Role = 'admin' | 'moderator' | 'producer' | 'performer';

export interface UserRole {
  userId: string;
  role: Role;
  assignedBy: string;
  assignedAt: Date;
  isActive: boolean;
  notes?: string;
}

export interface UserWithRole {
  id: string;
  email: string;
  fullName?: string;
  role: Role;
  lastLoginAt?: Date;
  createdAt: Date;
}

export interface Permission {
  resource: string;
  action: string;
  scope?: string;
}

export interface RoleAuditEntry {
  id: string;
  userId: string;
  oldRole?: Role;
  newRole: Role;
  changedBy: string;
  changedAt: Date;
  reason?: string;
  ipAddress?: string;
}

// Permission constants
export const PERMISSIONS = {
  USER_MANAGEMENT: { resource: 'users', action: 'manage' },
  SHOW_CREATE: { resource: 'shows', action: 'create' },
  SHOW_MANAGE_ALL: { resource: 'shows', action: 'manage', scope: 'all' },
  SHOW_MANAGE_OWN: { resource: 'shows', action: 'manage', scope: 'own' },
  PERFORMER_PROFILES_VIEW: { resource: 'performer_profiles', action: 'view' },
  PERFORMER_PROFILES_MANAGE: { resource: 'performer_profiles', action: 'manage' },
  CALENDAR_VIEW_ALL: { resource: 'calendar', action: 'view', scope: 'all' },
  CALENDAR_MANAGE_OWN: { resource: 'calendar', action: 'manage', scope: 'own' },
  CONTACTS_MANAGE: { resource: 'contacts', action: 'manage' },
  NOTIFICATIONS_SEND: { resource: 'notifications', action: 'send' }
} as const;
```

## API Endpoints

### GET /api/roles/user/:userId
Get current role for a user

**Authorization**: Admin, Moderator, or self  
**Response**:
```json
{
  "userId": "uuid",
  "role": "producer",
  "assignedBy": "uuid",
  "assignedAt": "2025-10-10T10:00:00Z",
  "isActive": true,
  "notes": "Default assignment"
}
```

**Errors**:
- `403`: Unauthorized to view user role
- `404`: User not found

### POST /api/roles/assign
Assign role to user

**Authorization**: Admin only (moderators can't change roles)  
**Request**:
```json
{
  "userId": "uuid",
  "role": "moderator",
  "notes": "Promoted to moderator for show management"
}
```

**Response**:
```json
{
  "success": true,
  "roleChange": {
    "userId": "uuid",
    "oldRole": "producer",
    "newRole": "moderator",
    "changedBy": "uuid",
    "changedAt": "2025-10-10T10:00:00Z"
  }
}
```

**Errors**:
- `403`: Only admins can assign roles
- `400`: Invalid role or attempting self-demotion
- `409`: User already has this role

### POST /api/roles/remove
Remove role from user (revert to producer)

**Authorization**: Admin only  
**Request**:
```json
{
  "userId": "uuid",
  "reason": "User requested role change"
}
```

### GET /api/roles/permissions/check
Check if user has specific permission

**Authorization**: Authenticated user  
**Query Parameters**:
- `resource`: The resource to check (e.g., "users", "shows")
- `action`: The action to check (e.g., "manage", "view")
- `scope`: Optional scope (e.g., "all", "own")
- `targetId`: Optional target resource ID

**Response**:
```json
{
  "hasPermission": true,
  "role": "admin",
  "reason": "Admin has all permissions"
}
```

### GET /api/users
Get users with role filtering

**Authorization**: Admin (all users), Moderator (producers/performers), Producer/Performer (none)  
**Query Parameters**:
- `role`: Filter by role (optional)
- `page`: Page number (default: 1)
- `limit`: Results per page (default: 50, max: 100)

**Response**:
```json
{
  "users": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "fullName": "John Doe",
      "role": "producer",
      "lastLoginAt": "2025-10-09T15:30:00Z",
      "createdAt": "2025-09-01T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "totalCount": 25,
    "totalPages": 1
  }
}
```

### GET /api/roles/audit/:userId
Get role change history for user

**Authorization**: Admin only  
**Response**:
```json
{
  "auditEntries": [
    {
      "id": "uuid",
      "userId": "uuid",
      "oldRole": "producer",
      "newRole": "moderator",
      "changedBy": "uuid",
      "changedAt": "2025-10-10T10:00:00Z",
      "reason": "Promoted for show management duties",
      "ipAddress": "192.168.1.1"
    }
  ]
}
```

## Error Handling

### Standard Error Response
```json
{
  "error": {
    "code": "PERMISSION_DENIED",
    "message": "You do not have permission to perform this action",
    "details": {
      "requiredRole": "admin",
      "currentRole": "producer"
    }
  }
}
```

### Error Codes
- `PERMISSION_DENIED`: User lacks required permission
- `INVALID_ROLE`: Role value is not valid
- `USER_NOT_FOUND`: Target user does not exist
- `ROLE_CONFLICT`: User already has requested role
- `SELF_DEMOTION_PREVENTED`: Admin cannot demote themselves
- `RATE_LIMIT_EXCEEDED`: Too many role changes in short period

## Implementation Notes

### Service Layer
- Role checks should be cached for 5 minutes to reduce database load
- Permission checks must be performed server-side for security
- All role changes must be logged to audit table
- Use Supabase RLS policies as primary security mechanism

### Real-Time Updates
- Role changes broadcast via Supabase real-time to affected user sessions
- UI should react immediately to role changes
- Session invalidation may be required for major role downgrades

### Validation Rules
- Only one active role per user at a time
- Admin role cannot be removed if it would leave zero admins
- New users default to "producer" role
- Role assignments require audit trail with reason