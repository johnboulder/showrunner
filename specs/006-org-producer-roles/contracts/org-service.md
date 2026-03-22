# Service Contracts: Organization Service

**Feature**: 006-org-producer-roles
**Service**: `app/services/org-service.ts`

## Types

```typescript
export interface Organization {
  id: string;
  name: string;
  description?: string;
  is_archived: boolean;
  archived_at?: string;
  archived_by?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  org_id: string;
  user_id: string;
  role: 'producer-admin' | 'producer-user';
  is_active: boolean;
  joined_at: string;
  invited_by?: string;
  created_at: string;
  updated_at: string;
  // Joined user data (optional)
  user?: {
    id: string;
    email: string;
  };
}

export interface OrgInvitation {
  id: string;
  org_id: string;
  invited_by: string;
  invited_email: string;
  role: 'producer-admin' | 'producer-user';
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  accepted_at?: string;
  created_at: string;
}

export type CreateOrgData = {
  name: string;
  description?: string;
};

export type InviteMemberData = {
  org_id: string;
  email: string;
  role: 'producer-admin' | 'producer-user';
};
```

## Methods

### Organization CRUD

```typescript
// Create a new organization. Creator becomes producer-admin automatically.
createOrganization(data: CreateOrgData): Promise<{ data: Organization | null; error: any }>

// Get all active (non-archived) organizations for the current user.
getUserOrganizations(): Promise<{ data: Organization[] | null; error: any }>

// Get a single organization by ID (must be a member).
getOrganization(orgId: string): Promise<{ data: Organization | null; error: any }>

// Update organization settings (name, description). Producer-admin only.
updateOrganization(orgId: string, data: Partial<CreateOrgData>): Promise<{ data: Organization | null; error: any }>

// Soft-archive an organization. Producer-admin only.
archiveOrganization(orgId: string): Promise<{ data: Organization | null; error: any }>

// Restore an archived organization. System admin only.
restoreOrganization(orgId: string): Promise<{ data: Organization | null; error: any }>
```

### Membership Management

```typescript
// Get all active members of an organization. Must be a member.
getOrgMembers(orgId: string): Promise<{ data: OrganizationMember[] | null; error: any }>

// Change a member's role. Producer-admin only. Cannot demote last admin.
updateMemberRole(memberId: string, role: 'producer-admin' | 'producer-user'): Promise<{ data: OrganizationMember | null; error: any }>

// Remove a member from organization. Producer-admin only. Cannot remove last admin.
removeMember(memberId: string): Promise<{ data: null; error: any }>
```

### Invitation Management

```typescript
// Send an email invitation. Producer-admin only.
inviteMember(data: InviteMemberData): Promise<{ data: OrgInvitation | null; error: any }>

// Get all pending invitations for an organization. Producer-admin only.
getPendingInvitations(orgId: string): Promise<{ data: OrgInvitation[] | null; error: any }>

// Revoke a pending invitation. Producer-admin only.
revokeInvitation(invitationId: string): Promise<{ data: null; error: any }>

// Accept an invitation by token. Any authenticated user.
acceptInvitation(token: string): Promise<{ data: OrganizationMember | null; error: any }>
```

## Return Convention

All methods return `{ data: T | null; error: any }` consistent with existing service patterns (shows-service.ts).
