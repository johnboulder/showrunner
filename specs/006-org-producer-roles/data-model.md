# Data Model: Organization-Based Producer Roles & Shows Navigation

**Feature**: 006-org-producer-roles
**Date**: 2026-03-20

## Entity Relationship Overview

```
┌─────────────┐     ┌──────────────────────┐     ┌─────────────┐
│  auth.users  │────<│  organization_members │>────│organizations│
│              │     │  (role: producer-     │     │             │
│              │     │   admin/producer-user)│     │  (name,     │
│              │     └──────────────────────┘     │   archived) │
│              │                                   └──────┬──────┘
│              │     ┌──────────────────────┐            │
│              │────<│     user_roles        │       owns │
│              │     │  (global: admin,      │            │
│              │     │   moderator,performer)│     ┌──────┴──────┐
│              │     └──────────────────────┘     │    shows     │
│              │                                   │  (org_id,   │
│              │     ┌──────────────────────┐     │   created_by)│
│              │────<│   org_invitations     │>────┤             │
│              │     │  (token, email, role, │     └──────┬──────┘
│              │     │   expires_at)         │            │
│              │     └──────────────────────┘     ┌──────┴──────┐
│              │                                   │show_instances│
│              │     ┌──────────────────────┐     └──────┬──────┘
│              │────<│  user_preferences     │            │
│              │     │  (active_org_id)      │     ┌──────┴──────────────┐
│              │     └──────────────────────┘     │show_instance_        │
│              │                                   │       performers     │
└──────────────┘                                   │(booking_status, etc.)│
                                                   └──────┬──────────────┘
                                                          │
                                                   ┌──────┴──────────────┐
                                                   │performer_contact_log │
                                                   │(contact_type,       │
                                                   │ contacted_at,       │
                                                   │ message_type)       │
                                                   └─────────────────────┘
```

## New Entities

### organizations

The core grouping entity for producers.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Primary key |
| name | TEXT | NOT NULL, UNIQUE | Organization display name |
| description | TEXT | | Optional description |
| is_archived | BOOLEAN | DEFAULT false | Soft-archive flag (no hard delete) |
| archived_at | TIMESTAMPTZ | | When archived |
| archived_by | UUID | FK → auth.users | Who archived it |
| created_by | UUID | NOT NULL, FK → auth.users | Creator (initial producer-admin) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation timestamp |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update timestamp |

**Validation rules**:
- Name must be unique system-wide (case-insensitive)
- Name must be 1-100 characters
- Archived organizations are hidden from active queries but data preserved

### organization_members

Join table between users and organizations with org-scoped role.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Primary key |
| org_id | UUID | NOT NULL, FK → organizations ON DELETE CASCADE | Organization reference |
| user_id | UUID | NOT NULL, FK → auth.users ON DELETE CASCADE | User reference |
| role | TEXT | NOT NULL, CHECK IN ('producer-admin', 'producer-user') | Org-scoped role |
| is_active | BOOLEAN | DEFAULT true | Membership active flag |
| joined_at | TIMESTAMPTZ | DEFAULT NOW() | When user joined |
| invited_by | UUID | FK → auth.users | Who invited this member |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

**Constraints**:
- UNIQUE (org_id, user_id) — one membership per user per org
- The last producer-admin cannot be removed/demoted (enforced via trigger)

**State transitions**:
- Active → Inactive (removed from org, is_active = false)
- Inactive → Active (re-invited, is_active = true)
- producer-user ↔ producer-admin (role change by producer-admin)

### org_invitations

Email-based invitation system for adding users to organizations.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Primary key |
| org_id | UUID | NOT NULL, FK → organizations ON DELETE CASCADE | Target organization |
| invited_by | UUID | NOT NULL, FK → auth.users | Producer-admin who sent invite |
| invited_email | TEXT | NOT NULL | Email address of invitee |
| role | TEXT | NOT NULL, CHECK IN ('producer-admin', 'producer-user') | Role to assign on acceptance |
| token | TEXT | NOT NULL, UNIQUE | Secure random token for invite link |
| status | TEXT | NOT NULL, DEFAULT 'pending', CHECK IN ('pending', 'accepted', 'revoked', 'expired') | Invitation status |
| expires_at | TIMESTAMPTZ | NOT NULL | Expiration timestamp (7 days from creation) |
| accepted_at | TIMESTAMPTZ | | When accepted |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation timestamp |

**Validation rules**:
- Token generated as 32-byte random hex string
- expires_at must be after created_at
- Only one active (pending) invitation per email per org

**State transitions**:
- pending → accepted (user follows link and joins)
- pending → revoked (producer-admin cancels)
- pending → expired (expires_at passed, cleaned up by query filter)

### performer_contact_log

Append-only log of contact attempts for performers on show instances.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Primary key |
| show_instance_id | UUID | NOT NULL, FK → show_instances ON DELETE CASCADE | Show instance reference |
| performer_id | UUID | NOT NULL, FK → performer_profiles ON DELETE CASCADE | Performer reference |
| contacted_by | UUID | NOT NULL, FK → auth.users | Who initiated contact |
| contact_type | TEXT | NOT NULL, CHECK IN ('email', 'sms', 'phone') | Method of contact |
| message_type | TEXT | NOT NULL, CHECK IN ('confirmation_request', 'general', 'reminder') | Purpose of contact |
| notes | TEXT | | Optional notes about the contact |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | When contact was made |

**Indexes**:
- (show_instance_id, performer_id, created_at DESC) — for "latest contact" queries
- (performer_id, created_at DESC) — for performer contact history

### user_preferences

User-scoped preferences including active organization selection.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK, DEFAULT gen_random_uuid() | Primary key |
| user_id | UUID | NOT NULL, UNIQUE, FK → auth.users ON DELETE CASCADE | User reference |
| active_org_id | UUID | FK → organizations ON DELETE SET NULL | Currently selected org |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

## Modified Entities

### shows (MODIFIED)

| Change | Details |
|--------|---------|
| ADD column | `org_id UUID NOT NULL FK → organizations ON DELETE CASCADE` — organization that owns the show |
| RENAME column | `user_id` → `created_by` — retains audit trail of who created the show |
| ADD index | `(org_id)` — for org-scoped queries |
| UPDATE RLS | Policies change from `user_id = auth.uid()` to `org_id = ANY(public.get_user_org_ids())` |

### show_instances (MODIFIED)

| Change | Details |
|--------|---------|
| RENAME column | `user_id` → `created_by` — same rationale as shows |
| UPDATE RLS | Cascade from shows: access via show's org_id |

### user_roles (MODIFIED)

| Change | Details |
|--------|---------|
| UPDATE CHECK | Remove 'producer' from allowed roles: CHECK (role IN ('admin', 'moderator', 'performer')) |
| KEEP unique index | One active global role per user (user_id) WHERE is_active = true |
| Note | Users can now have zero global roles (if they only have org-scoped producer roles) |

## Helper Functions (SECURITY DEFINER)

### get_user_org_ids(user_uuid UUID)
Returns UUID[] of all active organization IDs for the user. Used in RLS policies to avoid recursive queries.

### get_user_org_role(user_uuid UUID, org_uuid UUID)
Returns the user's role within a specific org, or NULL if not a member. Used for permission checks.

### check_last_admin_constraint()
Trigger function on organization_members that prevents removal/demotion of the last producer-admin.

## Migration Strategy

### Step 1: Create new tables
Create organizations, organization_members, org_invitations, performer_contact_log, user_preferences tables with all constraints and indexes.

### Step 2: Migrate existing producers
- For each user with an active 'producer' role in user_roles:
  1. Create a default organization named "{user_email}'s Organization"
  2. Add user as producer-admin in organization_members
  3. Update all shows where user_id = that user → set org_id to the new org
  4. Update all show_instances similarly
- Remove 'producer' from user_roles CHECK constraint
- Delete existing 'producer' rows from user_roles (role is now in org_members)

### Step 3: Update RLS policies
Replace user_id-based show/instance policies with org_id-based policies using get_user_org_ids().

### Step 4: Rename columns
Rename shows.user_id → created_by, show_instances.user_id → created_by.
