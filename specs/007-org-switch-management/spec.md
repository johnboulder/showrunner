# Feature Specification: Organization Switching & Management

**Feature Branch**: `007-org-switch-management`
**Created**: 2026-03-27
**Status**: Draft

## Clarifications

### Session 2026-03-27

- Q: How does the system link an email invitation to a new account when the invited user signs up? → A: Invitation email contains a unique opaque invitation token link; user signs up via that link and is auto-added to the org upon account creation (token is consumed on use)
- Q: How is the user's active organization persisted across page refreshes and new sessions? → A: Active org is persisted in the user's profile in the database; consistent across devices and survives browser restart
- Q: What happens when a non-admin user attempts to access the org management page URL directly? → A: Redirect to the application home page and display a brief notification informing the user they do not have permission
- Q: How long before an invitation token expires? → A: 7 days
- Q: Where and how are pending (unaccepted) invitations displayed on the org management page? → A: Pending invitees appear in the same member list as confirmed members, distinguished by a pending status indicator; clicking their manage icon opens a manage invite prompt (not the standard role assignment UI)
**Input**: User description: "Users should be able to select an active organization by hovering over the name of the org that is currently active in the upper right hand corner of the nav bar, and selecting the org they wish to switch to from a dropdown menu. There should be an option in this menu to manage the current organization. This option should be differentiated from the other options in the dropdown. When selecting the manage their org, they should be taken to a new page where they can manage users in their org. Managing the org in the dropdown as well as the page itself should only be accessible and visible to users with producer-admin in the org. On the org management page, users should see a list of users in their org and their roles. They should be able to assign users as producer-user or producer-admin. They be able to add users to their org via the user's email. On the backend, we should check if the user already has an account. If they do, they should be added to the org. In the event that user doesn't have an account they should be invited via email."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Switch Active Organization (Priority: P1)

A user who belongs to multiple organizations can switch their active organization context directly from the navigation bar. The user sees the current active organization name in the upper right corner of the nav bar. When they interact with the org name, a dropdown appears listing all organizations they belong to. Selecting a different org updates their active context across the application.

**Why this priority**: Organization switching is core navigation infrastructure. Without it, multi-org users have no way to operate within different organizational contexts. All other stories depend on an established active org context.

**Independent Test**: Can be fully tested by logging in as a user belonging to two or more organizations, clicking the org name in the nav bar, and verifying that selecting a different org updates the displayed org name and the application context.

**Acceptance Scenarios**:

1. **Given** a user belongs to multiple organizations and is viewing any page, **When** they interact with the active org name in the nav bar, **Then** a dropdown appears listing all organizations they are a member of
2. **Given** the org dropdown is open, **When** the user selects a different organization, **Then** the active organization is updated and the dropdown closes
3. **Given** the org dropdown is open, **When** the user selects the already active organization, **Then** the active organization remains unchanged and the dropdown closes
4. **Given** a user belongs to only one organization, **When** they interact with the org name in the nav bar, **Then** a dropdown appears showing only their single organization (no other orgs to switch to)

---

### User Story 2 - Access Org Management (Priority: P2)

A producer-admin of the current active organization sees a "Manage Organization" option in the org dropdown that is visually differentiated from the list of orgs. Selecting it navigates them to a dedicated organization management page. Non-admin users do not see this option and cannot access the management page.

**Why this priority**: Admin-only access to org management is a security and usability requirement. The management page delivers no value without proper access controls, and those controls must be in place before management features are built on top.

**Independent Test**: Can be fully tested by verifying that a producer-admin user sees the "Manage Organization" option in the dropdown and can navigate to the management page, while a producer-user in the same org cannot see the option and is denied access if they attempt to navigate directly to the URL.

**Acceptance Scenarios**:

1. **Given** the active organization has the current user as a producer-admin, **When** they open the org dropdown, **Then** a visually distinct "Manage Organization" option appears below the organization list
2. **Given** the active organization has the current user as a producer-user (non-admin), **When** they open the org dropdown, **Then** no "Manage Organization" option is displayed
3. **Given** a producer-admin selects "Manage Organization" from the dropdown, **When** the selection is confirmed, **Then** they are navigated to the organization management page for the active org
4. **Given** a non-admin user attempts to navigate directly to the org management page URL, **When** the page loads, **Then** they are redirected to the application home page and shown a brief notification stating they do not have permission to access that page

---

### User Story 3 - View and Manage Org User Roles (Priority: P3)

A producer-admin on the organization management page sees a list of all users in the organization along with their current roles. They can change any user's role between producer-user and producer-admin.

**Why this priority**: Viewing and adjusting user roles is the primary management capability of the org management page and delivers the most immediate operational value to administrators.

**Independent Test**: Can be fully tested by navigating to the org management page as a producer-admin and verifying that all org members are listed with their roles, and that changing a role updates it immediately.

**Acceptance Scenarios**:

1. **Given** a producer-admin is on the org management page, **When** the page loads, **Then** a unified list of all confirmed members and pending invitees is displayed; confirmed members show their name/email and role; pending invitees show their invited email address and a pending status indicator
2. **Given** a producer-admin views a confirmed member in the list, **When** they change the user's role to producer-admin, **Then** the role change is saved and reflected immediately in the list
3. **Given** a producer-admin views a confirmed member in the list, **When** they change the user's role to producer-user, **Then** the role change is saved and reflected immediately in the list
4. **Given** a producer-admin attempts to change their own role, **When** they are the only producer-admin in the org, **Then** the change is prevented and an explanatory message is shown
5. **Given** a producer-admin clicks the manage icon on a pending invitee row, **When** the action is triggered, **Then** a manage invite prompt opens (not the role assignment UI) allowing the admin to take actions on the invitation

---

### User Story 4 - Add User to Organization by Email (Priority: P4)

A producer-admin can add a new member to their organization by entering the person's email address. If the person already has an account, they are added immediately. If they do not have an account, they receive an email invitation to join the platform and the organization.

**Why this priority**: Growing an organization's membership is essential for operational use, but it is a separate flow that builds on the established user management foundation.

**Independent Test**: Can be fully tested by entering an existing user's email and verifying they are added, then entering a new email and verifying an invitation is sent and the pending invite is tracked.

**Acceptance Scenarios**:

1. **Given** a producer-admin is on the org management page, **When** they enter a valid email address and submit the add-user form, **Then** the system checks whether an account exists for that email
2. **Given** the entered email belongs to an existing user account, **When** the producer-admin submits the form, **Then** that user is added to the organization with the producer-user role and appears in the member list
3. **Given** the entered email does not belong to any existing account, **When** the producer-admin submits the form, **Then** an invitation email is sent to that address and the invitee appears in the member list with a pending status indicator
4. **Given** the entered email already belongs to a current member of the organization, **When** the producer-admin submits the form, **Then** an informative message is shown indicating the user is already a member and no duplicate is created
5. **Given** the entered email already has a pending invitation for the organization, **When** the producer-admin submits the form, **Then** an informative message is shown indicating an invitation is already pending

---

### Edge Cases

- What happens when a user's only organization is removed from their membership while they are logged in?
- How does the system handle switching to an org when the session context fails to update?
- What if an invited user creates an account with a different email than the one invited? *(Resolved: token-based flow — the sign-up page is pre-scoped by the token, so account creation is tied to the token, not the email address)*
- What happens when a producer-admin attempts to demote themselves when no other producer-admin exists in the org?
- What happens when an invited user clicks an invitation link after it has expired (7 days)? The system should inform the user the link has expired and prompt them to request a new invitation from their organization admin.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The navigation bar MUST display the name of the currently active organization in the upper right corner at all times when a user is authenticated and belongs to at least one organization; if an authenticated user has no organization memberships the org switcher MUST render nothing
- **FR-002**: Users MUST be able to open an organization selection dropdown by interacting with the active org name in the nav bar
- **FR-003**: The org dropdown MUST list all organizations the authenticated user is a member of
- **FR-004**: Selecting an organization from the dropdown MUST update the user's active organization context throughout the application and persist the selection to the user's profile in the database so it is restored on subsequent logins and page loads
- **FR-005**: The org dropdown MUST include a visually differentiated "Manage Organization" option that is separate from the organization list items
- **FR-006**: The "Manage Organization" option MUST only be visible to users who hold the producer-admin role in the currently active organization
- **FR-007**: The organization management page MUST be accessible only to users with the producer-admin role for the organization being managed; all other users MUST be redirected to the application home page with a notification informing them they do not have permission to access that page
- **FR-008**: The organization management page MUST display a unified list containing both confirmed members and pending invitees; confirmed members MUST show their identifying information and current role; pending invitees MUST show their invited email address and a visual pending status indicator that distinguishes them from confirmed members
- **FR-009**: Producer-admins MUST be able to change any member's role to either producer-user or producer-admin from the org management page
- **FR-010**: The system MUST prevent any action that would leave an organization with zero producer-admins
- **FR-011**: Producer-admins MUST be able to add a user to the organization by submitting the user's email address on the org management page
- **FR-012**: When a submitted email matches an existing user account, the system MUST add that user to the organization immediately with the producer-user role
- **FR-013**: When a submitted email does not match any existing user account, the system MUST send an invitation email to that address containing a unique opaque invitation token link that scopes the sign-up flow to the inviting organization; the token MUST be single-use and MUST expire after 7 days
- **FR-014**: The system MUST prevent duplicate membership and duplicate pending invitations; attempting to add an already-member or already-invited email MUST surface an informative message
- **FR-015**: Role changes MUST take effect immediately and be reflected in the member list without requiring a page reload
- **FR-016**: Clicking the manage icon on a pending invitee row MUST open a manage invite prompt; this prompt is distinct from the role assignment UI used for confirmed members and MUST NOT offer role assignment options for unaccepted invitations

### Key Entities

- **Organization**: A named group entity that users belong to; users may belong to multiple organizations; one organization is designated as the user's active context at any time; the active organization is stored on the user's profile record in the database
- **OrganizationMember**: Represents a user's membership in an organization; tracks the user, the organization, and the role (producer-user or producer-admin) held within that org
- **Invitation**: A pending invitation tied to an email address and an organization; carries a unique signed token that is embedded in the invitation email link; appears in the org management member list with a pending status indicator until accepted or expired; exists in an unaccepted state until the invited person clicks the token link, creates an account, and is auto-added to the org (token consumed), or the token expires after 7 days

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can switch their active organization in under 5 seconds from any page in the application
- **SC-002**: Zero unauthorized accesses to the organization management page by non-admin users (100% access control enforcement)
- **SC-003**: Producer-admins can add an existing user to their organization in under 30 seconds from the org management page
- **SC-004**: Invitation emails are delivered to the invitee within 5 minutes of the producer-admin submitting the form
- **SC-005**: Role changes made on the org management page are reflected in the member list immediately upon save, with no page reload required
- **SC-006**: 100% of attempts to create duplicate membership or duplicate invitations are caught and surfaced with informative feedback

## Assumptions

- A user's active organization is persisted in the user's profile record in the database; it defaults to the first (or only) organization they belong to on first login and is updated whenever the user switches orgs
- Newly added or invited users receive the producer-user role by default
- Removing users from an organization is out of scope for this feature
- An invited user who creates an account MUST do so via the opaque invitation token link in the invitation email; on account creation through that link the token is consumed and the user is automatically added to the organization with the producer-user role
- Resend (resend.com) is the email delivery service for invitation emails; this is a new dependency for this feature and requires a `RESEND_API_KEY` environment variable; Resend free tier (3,000 emails/month, 100/day) is sufficient for expected usage
