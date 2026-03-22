# Feature Specification: Organization-Based Producer Roles & Shows Navigation

**Feature Branch**: `006-org-producer-roles`
**Created**: 2026-03-20
**Status**: Draft
**Input**: User description: "Update relations to support organizations containing producers with producer-admin and producer-user roles. Support dual producer/performer roles per user. Restructure /shows navigation with producing/performing paths. Update show instance card with performer confirmation status, contact tracking, and confirmation message button."

## Clarifications

### Session 2026-03-20

- Q: What happens when an organization is deleted? → A: Organizations use soft-archive (hidden from active views, all data preserved, restorable). No hard-delete.
- Q: What happens to the existing admin and moderator roles? → A: Admin and moderator remain as global system-level roles, orthogonal to org-scoped producer roles. A user can hold both a global role and org-scoped producer roles simultaneously.
- Q: How should the "completed" booking status map to the confirmation indicator? → A: "Completed" is not utilized as a confirmation status indicator. Only pending, confirmed, declined, and cancelled are mapped.
- Q: How should /shows/producing handle users in multiple organizations? → A: An organization switcher dropdown in the upper-right of the nav bar identifies the active organization. /shows/producing filters to the active org's shows. Users switch orgs via this dropdown.
- Q: How does the "invite a user to an organization" flow work? → A: Email-based invite. Producer-admin sends an invitation link via email; recipient creates an account (or logs in) and is auto-joined to the org with the assigned role.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Organization Creation and Producer Management (Priority: P1)

A producer-admin creates an organization to group their production team. They invite other producers to the organization, assigning them either producer-admin or producer-user roles. Producer-admins can manage the organization settings, add/remove members, and change member roles. Producer-users can manage shows within the organization but cannot modify org membership or settings.

**Why this priority**: Organizations are the foundational data model change that all other features depend on. Without organizations, producer roles have no context, and show ownership cannot be scoped correctly.

**Independent Test**: Can be fully tested by creating an organization, adding producers with different roles, and verifying that producer-admins can manage members while producer-users cannot. Delivers the core multi-tenant producer model.

**Acceptance Scenarios**:

1. **Given** a logged-in user with producer privileges, **When** they create a new organization with a name, **Then** the organization is created and they are assigned the producer-admin role within it.
2. **Given** a producer-admin of an organization, **When** they invite a user by email as a producer-user, **Then** an invitation email is sent with a link that, when followed, adds the user to the organization with producer-user permissions.
3. **Given** a producer-admin of an organization, **When** they change a producer-user's role to producer-admin, **Then** that user gains the ability to manage organization members and settings.
4. **Given** a producer-user in an organization, **When** they attempt to add or remove members, **Then** they are denied access and shown an appropriate message.
5. **Given** a producer-admin, **When** they remove a producer-user from the organization, **Then** that user can no longer access the organization's shows or data.

---

### User Story 2 - Shows Navigation Split: Producing vs. Performing (Priority: P2)

When a user navigates to /shows, they see a landing page with two clearly labeled cards: one for "Producing" (linking to /shows/producing) and one for "Performing" (linking to /shows/performing). The /shows/producing page displays the current shows management interface (listing shows the user produces). The /shows/performing page shows a placeholder indicating the feature is coming soon.

**Why this priority**: This navigation restructure establishes the dual-role user experience. It must work independently of organization changes and provides immediate value by clearly separating the two primary user workflows.

**Independent Test**: Can be fully tested by navigating to /shows and verifying both cards appear, clicking "Producing" loads the existing show management page at /shows/producing, and clicking "Performing" shows a placeholder page at /shows/performing.

**Acceptance Scenarios**:

1. **Given** an authenticated user with any role, **When** they navigate to /shows, **Then** they see a page with two cards: "Producing" and "Performing".
2. **Given** a user on the /shows landing page, **When** they click the "Producing" card, **Then** they are taken to /shows/producing which displays the current shows list and management interface.
3. **Given** a user on the /shows landing page, **When** they click the "Performing" card, **Then** they are taken to /shows/performing which displays a "Coming Soon" placeholder.
4. **Given** a user who navigates directly to /shows/producing, **Then** the existing show management page renders correctly with all current functionality intact.

---

### User Story 3 - Role-Aware Navigation Menu (Priority: P2)

The navigation menu dynamically adapts based on the user's roles. If a user has both producer and performer roles, hovering over the "Shows" nav item reveals a dropdown with "Producing" and "Performing" options. If a user has only one of those roles, clicking "Shows" takes them directly to the appropriate sub-page (/shows/producing for producers, /shows/performing for performers) without a dropdown.

**Why this priority**: Navigation UX is critical for dual-role users to quickly access the right context. This is tied to the navigation split and must ship together with Story 2 for a coherent experience.

**Independent Test**: Can be tested by logging in as users with different role combinations and verifying the nav menu behavior: dropdown for dual-role users, direct link for single-role users.

**Acceptance Scenarios**:

1. **Given** a user with both producer and performer roles, **When** they hover over the "Shows" nav link, **Then** a dropdown appears with "Producing" and "Performing" options.
2. **Given** a user with both roles who sees the dropdown, **When** they click "Producing", **Then** they navigate to /shows/producing and the dropdown closes.
3. **Given** a user with only a producer role, **When** they click the "Shows" nav link, **Then** they are taken directly to /shows/producing (no dropdown).
4. **Given** a user with only a performer role, **When** they click the "Shows" nav link, **Then** they are taken directly to /shows/performing (no dropdown).
5. **Given** a user with neither producer nor performer role (e.g., admin only), **When** they view the nav menu, **Then** the "Shows" link navigates to /shows (the landing page with both cards).

---

### User Story 4 - Performer Confirmation Status on Show Instance Card (Priority: P3)

On the show instance management card, each performer listed displays a visual confirmation status indicator: "Pending" (orange icon), "Confirmed" (green check), or "Unavailable" (red X). This status reflects the performer's current booking status for that specific show instance.

**Why this priority**: Producers need at-a-glance visibility into which performers are confirmed for a show. This is an enhancement to the existing card and relies on data already tracked in the system (booking_status field).

**Independent Test**: Can be tested by viewing a show instance card with performers in different booking statuses and verifying the correct colored icon and label appears next to each performer.

**Acceptance Scenarios**:

1. **Given** a show instance with a performer whose booking status is "pending", **When** the producer views the show instance card, **Then** an orange indicator with "Pending" label appears next to that performer.
2. **Given** a show instance with a performer whose booking status is "confirmed", **When** the producer views the card, **Then** a green check icon with "Confirmed" label appears.
3. **Given** a show instance with a performer whose booking status is "declined" or "cancelled", **When** the producer views the card, **Then** a red X icon with "Unavailable" label appears.
4. **Given** a show instance with multiple performers in different statuses, **When** the producer views the card, **Then** each performer displays their own individual status indicator.

---

### User Story 5 - Performer Contact Tracking on Show Instance Card (Priority: P3)

Each performer on a show instance card displays whether they have been contacted about the show. The "contacted" status updates automatically when an email or text message is sent to the performer (messaging services are out of scope for this feature; only the data model and display are implemented now). Producers can see at a glance which performers still need to be reached.

**Why this priority**: Contact tracking is essential for producer workflow but depends on the card UI updates from Story 4. The data model is set up now so messaging services can populate it later.

**Independent Test**: Can be tested by viewing a show instance card and verifying that performers display a "Contacted" or "Not Contacted" indicator based on the stored contact status.

**Acceptance Scenarios**:

1. **Given** a performer on a show instance who has not been contacted, **When** the producer views the card, **Then** a "Not Contacted" indicator is displayed for that performer.
2. **Given** a performer on a show instance who has been contacted, **When** the producer views the card, **Then** a "Contacted" indicator is displayed, along with the method of contact (email or text) and when they were last contacted.
3. **Given** a show instance with a mix of contacted and not-contacted performers, **When** the producer views the card, **Then** each performer shows their individual contact status.

---

### User Story 6 - Send Confirmation Request Button (Priority: P3)

At the bottom of each performer entry on the show instance card, a "Send Confirmation" button is displayed. When clicked, this button records that a confirmation request has been sent to the performer and updates the UI accordingly. The actual delivery mechanism (email/text) is not implemented in this feature — clicking the button only records the intent and updates the contact tracking status.

**Why this priority**: This is the action trigger that ties together the contact tracking and confirmation workflows. It provides the UI affordance now so the messaging backend can be wired in later without additional UI changes.

**Independent Test**: Can be tested by clicking the "Send Confirmation" button for a performer and verifying the contact status updates to reflect that a confirmation request was sent, including a timestamp.

**Acceptance Scenarios**:

1. **Given** a performer on a show instance who has not been sent a confirmation request, **When** the producer clicks "Send Confirmation", **Then** the system records the confirmation request with a timestamp and updates the performer's contact status to "Contacted".
2. **Given** a performer who has already been sent a confirmation request, **When** the producer views the card, **Then** the button label changes to "Resend Confirmation" and shows when the last request was sent.
3. **Given** a producer clicks "Send Confirmation", **When** the action completes, **Then** a brief success notification confirms the request was recorded.

---

### User Story 7 - Dual Role Support (Priority: P1)

A user can hold both producer and performer roles simultaneously. The system tracks each role independently. A user's producer role is scoped to an organization (producer-admin or producer-user), while their performer role is global. The user's experience adapts based on which roles they hold — navigation, permissions, and accessible features all reflect their combined role set.

**Why this priority**: Dual-role support is a foundational requirement that affects the data model, navigation, and permissions. It must be designed alongside organizations to ensure the role system works correctly.

**Independent Test**: Can be tested by assigning a user both a producer role (within an organization) and a performer role, then verifying they can access both producing and performing features and the navigation reflects both roles.

**Acceptance Scenarios**:

1. **Given** a user with only a performer role, **When** they are assigned a producer role within an organization, **Then** they retain their performer role and gain producer capabilities within that organization.
2. **Given** a user with both roles, **When** they view their profile, **Then** both roles are displayed with their respective scopes.
3. **Given** a user with both roles, **When** they access the /shows page, **Then** both "Producing" and "Performing" options are available to them.
4. **Given** a user who is removed from an organization (losing producer role), **When** they still have a performer role, **Then** they retain full performer access and the navigation adjusts to show only performer options.

---

### Edge Cases

- What happens when a user belongs to multiple organizations? The nav bar includes an organization switcher dropdown in the upper-right. The user selects their active organization and /shows/producing filters to that org's shows. The selected org persists across navigation until changed.
- What happens when the last producer-admin leaves an organization? The system should prevent the last producer-admin from leaving or being removed, requiring them to first promote another member to producer-admin.
- What happens when a user with no roles navigates to /shows? They see the landing page with both cards but are informed they need a role assignment to access either section.
- How does the system handle a performer whose status changes between page loads? The card should show the most recently saved status; real-time updates are out of scope for this feature.
- What happens if a user clicks "Send Confirmation" while offline or the request fails? An error message is displayed and the contact status is not updated.

## Requirements *(mandatory)*

### Functional Requirements

#### Organization Management

- **FR-001**: System MUST allow users to create organizations with a unique name.
- **FR-002**: The user who creates an organization MUST be automatically assigned the producer-admin role within that organization.
- **FR-003**: Producer-admins MUST be able to invite users to their organization by email, assigning them either producer-admin or producer-user roles. The system sends an invitation link; the recipient creates an account (or logs in with an existing account) and is automatically joined to the organization with the assigned role.
- **FR-003a**: Invitation links MUST expire after a reasonable period and MUST be single-use.
- **FR-003b**: The system MUST display pending invitations to the producer-admin so they can track and revoke outstanding invites.
- **FR-004**: Producer-admins MUST be able to change a member's role between producer-admin and producer-user.
- **FR-005**: Producer-admins MUST be able to remove members from the organization.
- **FR-006**: System MUST prevent the removal or demotion of the last producer-admin in an organization.
- **FR-006a**: System MUST support soft-archiving organizations (hiding from active views while preserving all data including shows, instances, and membership). Hard-deletion of organizations is not supported.
- **FR-006b**: A soft-archived organization MUST be restorable by a system admin.
- **FR-007**: System MUST scope show ownership to an organization — shows belong to an organization, not individual users.

#### Role System Updates

- **FR-008**: System MUST support a user holding multiple roles simultaneously (e.g., both producer and performer).
- **FR-009**: Producer roles (producer-admin, producer-user) MUST be scoped to a specific organization.
- **FR-010**: The performer role MUST remain a global role, not scoped to any organization.
- **FR-011**: System MUST replace the current single "producer" role with the two organization-scoped roles: producer-admin and producer-user.
- **FR-011a**: The existing admin and moderator roles MUST remain as global system-level roles, unchanged and orthogonal to org-scoped producer roles.
- **FR-011b**: A user MAY hold a global role (admin, moderator, performer) simultaneously with one or more org-scoped producer roles (producer-admin, producer-user).
- **FR-012**: System MUST maintain backward compatibility by migrating existing producer users to a default organization with producer-admin role.

#### Navigation Updates

- **FR-013**: The /shows route MUST display a landing page with two cards linking to /shows/producing and /shows/performing.
- **FR-014**: The /shows/producing route MUST render the existing shows management interface (current /shows functionality).
- **FR-015**: The /shows/performing route MUST render a placeholder page indicating the feature is not yet available.
- **FR-016**: For users with both producer and performer roles, the navigation menu MUST display a dropdown on hover over the "Shows" link with "Producing" and "Performing" options.
- **FR-017**: For users with only a producer role, clicking the "Shows" nav link MUST navigate directly to /shows/producing.
- **FR-018**: For users with only a performer role, clicking the "Shows" nav link MUST navigate directly to /shows/performing.
- **FR-018a**: The navigation bar MUST include an organization switcher dropdown in the upper-right area, visible when the user belongs to at least one organization.
- **FR-018b**: The organization switcher MUST display the name of the currently active organization and list all organizations the user belongs to.
- **FR-018c**: Selecting a different organization from the switcher MUST update the active organization context, and /shows/producing MUST filter to show only that organization's shows.
- **FR-018d**: The selected active organization MUST persist across page navigation until the user explicitly switches to a different organization.

#### Show Instance Card Updates

- **FR-019**: Each performer on a show instance card MUST display a confirmation status indicator: "Pending" (orange), "Confirmed" (green check), or "Unavailable" (red X).
- **FR-020**: The confirmation status indicator MUST map from the existing booking_status field: "pending" maps to Pending, "confirmed" maps to Confirmed, "declined" and "cancelled" map to Unavailable. The "completed" status is not displayed as a confirmation indicator.
- **FR-021**: Each performer on a show instance card MUST display a contact tracking indicator showing whether they have been contacted.
- **FR-022**: The contact tracking indicator MUST show the method of contact (email or text) and the timestamp of last contact when applicable.
- **FR-023**: Each performer entry on the show instance card MUST include a "Send Confirmation" button.
- **FR-024**: Clicking "Send Confirmation" MUST record a confirmation request with a timestamp and update the performer's contact status to "Contacted".
- **FR-025**: If a confirmation request has already been sent, the button MUST display "Resend Confirmation" and show when the last request was sent.
- **FR-026**: The "Send Confirmation" button MUST NOT actually send an email or text message (messaging services are out of scope).

#### Permissions

- **FR-027**: Producer-admin users MUST have permission to manage organization settings, membership, and all show operations within their organization.
- **FR-028**: Producer-user users MUST have permission to create, edit, and manage shows within their organization but MUST NOT manage organization settings or membership.
- **FR-029**: Performer users MUST only have access to features related to their performer profile and performing-related views.

### Key Entities

- **Organization**: A grouping entity for producers. Has a name, creation date, archived status, and contains members. Organizations own shows. Organizations use soft-archive lifecycle (no hard-delete); archived orgs are hidden from active views but all data is preserved.
- **Organization Membership**: A join between a user and an organization, with a role of either producer-admin or producer-user. A user can belong to multiple organizations.
- **User Roles (updated)**: A user can hold multiple roles simultaneously. Producer roles (producer-admin, producer-user) are scoped to organizations via organization membership. Performer, admin, and moderator roles remain global system-level roles, orthogonal to org membership.
- **Performer Contact Log**: A record of contact attempts for a performer on a specific show instance. Tracks the method (email, text), timestamp, and type of contact (e.g., confirmation request). Used by the show instance card to display contact status.

### Assumptions

- Existing producer users will be migrated to a default organization with producer-admin role to maintain backward compatibility.
- Organization names must be unique system-wide to avoid confusion.
- A user who creates an organization is the initial producer-admin; there is no separate approval flow.
- The "Send Confirmation" button records the event locally but does not trigger any external notification; this is intentional scaffolding for a future messaging feature.
- The /shows/performing placeholder page needs only minimal content (a heading and a "Coming Soon" message) — no data fetching or interactive elements.
- Users with no roles (e.g., newly registered users) can still view the /shows landing page but cannot access /shows/producing or /shows/performing content.
- "Contacted" status on the performer card reflects the most recent entry in the contact log, not a binary flag.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Producers can create an organization and add team members in under 2 minutes.
- **SC-002**: Users with both producer and performer roles can navigate to their desired view (producing or performing) within 2 clicks from any page.
- **SC-003**: Producers can determine the confirmation status of all performers on a show instance card at a glance without expanding any details.
- **SC-004**: 100% of existing producer users retain their current access after migration to the organization-based model.
- **SC-005**: The show instance card displays accurate confirmation status (Pending/Confirmed/Unavailable) for all performers assigned to an instance.
- **SC-006**: Producers can record a confirmation request for any performer with a single button click.
- **SC-007**: The navigation menu correctly adapts for all role combinations: producer-only, performer-only, both roles, and no roles.
