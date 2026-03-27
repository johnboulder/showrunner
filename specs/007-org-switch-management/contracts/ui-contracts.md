# UI Contracts: Organization Switching & Management

**Feature**: 007-org-switch-management  
**Date**: 2026-03-27

These contracts define observable behavior — what the UI must guarantee — without specifying implementation details.

---

## Component: OrgSwitcher (enhanced)

**Location**: `app/components/org-switcher.tsx`  
**Consumed by**: `app/components/nav-bar.tsx`

### Inputs (props)

No props — consumes `useOrg()` and `useRole()` from context.

### Observable Behavior

| Scenario | Expected Output |
|----------|----------------|
| User has 0 orgs | Component renders nothing (returns `null`) |
| User has 1 or more orgs | Active org name renders as a clickable `NavDropdown` trigger in the nav bar upper right |
| Dropdown opens | Lists all orgs the user belongs to, each selectable |
| Currently active org in list | Visually marked as the selected/active item |
| User selects a different org | Active org updates immediately; dropdown closes |
| User selects the active org | No state change; dropdown closes |
| User is `producer-admin` in active org | "Manage Organization" item appears below a `Divider`, visually distinct from org list items |
| User is `producer-user` in active org | No "Manage Organization" item; `Divider` not shown |
| User selects "Manage Organization" | Navigates to `/org/{activeOrgId}/members` |

### Non-Functional Constraints

- Org list items use the same font/size as other nav items
- "Manage Organization" item uses a distinct visual treatment (e.g., different color, icon, or text weight) to differentiate it from the org selection items
- Component is mobile-responsive (Bootstrap `NavDropdown` handles this)
- Active org name in the trigger is truncated with ellipsis if too long for the viewport

---

## Page: Org Management (`/org/:orgId/members`)

**Location**: `app/routes/org/org-members.tsx` (to be replaced)  
**Route guard**: Producer-admin only for the specified `orgId`; non-admins redirect to `/` with a notification

### Sections

#### Member & Invitee List

| Scenario | Expected Output |
|----------|----------------|
| Page loads | Unified list of all `is_active = true` org members AND all `status = 'pending'` invitations for the org |
| Confirmed member row | Shows display info (email), current role badge, and a manage/edit control |
| Pending invitee row | Shows invited email, "Pending" status indicator (visually distinct badge), manage icon; no role badge |
| User clicks manage icon on confirmed member | Role assignment UI opens (inline or modal) |
| User clicks manage icon on pending invitee | Manage invite prompt opens (see below) — NOT the role assignment UI |
| Admin changes a confirmed member's role | Role updates immediately in the list; no page reload required |
| Admin attempts to change their own role when they are the only `producer-admin` | Action is blocked; an explanatory message is shown |

#### Add User Form

| Scenario | Expected Output |
|----------|----------------|
| Admin enters a valid email and submits | System checks whether an account exists for that email |
| Email belongs to an existing account | User is added to the org as `producer-user`; appears in member list immediately in confirmed state |
| Email belongs to no account | Invitation email is sent; invitee appears in member list in pending state |
| Email already belongs to a current `is_active = true` member | Form shows an informative message; no duplicate created |
| Email already has a `status = 'pending'` invitation | Form shows an informative message; no duplicate invitation sent |
| Submitted email is not a valid email format | Client-side validation prevents submission; error shown inline |
| Form is submitted with an empty email field | Client-side validation prevents submission |

#### Manage Invite Prompt

Opened when clicking the manage icon on a pending invitee row.

| Scenario | Expected Output |
|----------|----------------|
| Prompt opens | Shows invited email, invitation expiry date, and available actions |
| Admin selects "Resend Invitation" | Expiry extended 7 days from now; new invitation email sent to the address; prompt closes |
| Admin selects "Cancel Invitation" (revoke) | Invitation status set to `revoked`; invitee removed from the list; prompt closes |
| Invitation is already expired when prompt opens | Expiry date shown in an "expired" visual state; only "Resend" action is available |

---

## Route: Accept Invitation (`/invite/:token`)

**Location**: `app/routes/invite/accept-invite.tsx` (already exists — needs extension)

### Extended Behavior for New Users

| Scenario | Expected Output |
|----------|----------------|
| Logged-in user visits invite link with valid token | Token is consumed; user is added to the org; user is redirected to the application |
| Unauthenticated user visits invite link with valid token | User is shown a sign-up/sign-in page with the token preserved in the flow; on account creation, token is consumed and user is added to the org |
| User visits invite link with an expired token | User sees an informative error message explaining the link has expired and asking them to request a new invitation |
| User visits invite link with an already-used or revoked token | User sees an informative error message |

---

## Server Actions

### `invite-member` action (POST `/org/:orgId/members` or dedicated action route)

**Triggered by**: Add User form submission on the org management page

| Input | Validation |
|-------|-----------|
| `email` | Required; valid email format |
| `orgId` | Must match an org where the current user is `producer-admin` |

**Behavior**:
1. Call `get_user_id_by_email(email)` via RPC
2. If user exists → call `addExistingMember(orgId, userId, invitedBy)` → return success with member data
3. If no user → call `inviteMember({ org_id, email, role: 'producer-user' })` → call Resend to send invitation email → return success with invitation data
4. If duplicate member or pending invite → return informative error message (not a 4xx; rendered in the form)

**Email sent**: Plain text or HTML email containing `{APP_URL}/invite/{token}`, org name, and the inviting admin's name/email.

### `update-role` action

**Triggered by**: Role change on confirmed member row

| Input | Validation |
|-------|-----------|
| `memberId` | Must be an `organization_members.id` in the current org |
| `role` | Must be `'producer-admin'` or `'producer-user'` |
| `orgId` | Must match an org where current user is `producer-admin` |

**Behavior**: Calls `orgService.updateMemberRole(memberId, role)`. If the DB trigger fires `check_last_admin_constraint`, catches the error and returns an informative message to the client.

### `manage-invite` action

**Triggered by**: Resend or Cancel actions in the Manage Invite Prompt

| Input | Validation |
|-------|-----------|
| `invitationId` | Must be an `org_invitations.id` in the current org |
| `action` | `'resend'` or `'revoke'` |
| `orgId` | Must match an org where current user is `producer-admin` |

**Behavior**:
- `revoke` → calls `orgService.revokeInvitation(invitationId)`
- `resend` → calls `orgService.resendInvitation(invitationId)` (extends expiry) + sends new email via Resend

### `set-active-org` action

**Triggered by**: OrgSwitcher org selection

| Input | Validation |
|-------|-----------|
| `orgId` | Must be in the user's org membership list |

**Behavior**: Calls `orgService.upsertUserPreferences(orgId)`. Fire-and-forget semantics — local context is already updated client-side before this fires.
