# Feature Specification: Fine-Grained Authorization & User Management

**Feature Branch**: `002-fine-grained-authorization`  
**Created**: 2025-10-10  
**Status**: Draft  
**Input**: User description: "Fine-grained authorization and user management page with role-based access control for Admin, Moderator, Performer, and Producer roles"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Role Assignment by Admin (Priority: P1)

An Admin user needs to assign roles to other users in the system to control what features they can access. This is the foundation of the authorization system and enables all other role-based functionality.

**Why this priority**: Without role assignment capability, the entire authorization system cannot function. This is the core administrative feature that enables all other role-based access controls.

**Independent Test**: Can be fully tested by creating an admin user, accessing the user management page, and successfully assigning/changing user roles. Delivers immediate administrative control value.

**Acceptance Scenarios**:

1. **Given** I am logged in as an Admin, **When** I navigate to the user management page, **Then** I see a list of all users with their current roles
2. **Given** I am on the user management page as an Admin, **When** I select a user and change their role from Producer to Moderator, **Then** the role change is saved and reflected immediately
3. **Given** I am on the user management page as an Admin, **When** I try to change my own role, **Then** I am prevented from demoting myself or I receive a warning confirmation
4. **Given** I am logged in as a non-Admin user, **When** I try to access the user management page, **Then** I receive an access denied error or am redirected

---

### User Story 2 - Feature Visibility Based on Role (Priority: P2)

Users with different roles should see different navigation options and features based on their assigned permissions. This creates the user experience that matches their authorization level.

**Why this priority**: This is what users will actually experience daily - appropriate features for their role. Essential for usability and security.

**Independent Test**: Can be tested by logging in as different role types and verifying the correct navigation items and features are visible/hidden.

**Acceptance Scenarios**:

1. **Given** I am logged in as a Producer (default role), **When** I view the navigation menu, **Then** I see shows, schedule, contacts, and profile options only
2. **Given** I am logged in as a Performer, **When** I view the navigation menu, **Then** I see shows (view-only), schedule, contacts, and profile options
3. **Given** I am logged in as a Moderator, **When** I view the navigation menu, **Then** I see all Producer/Performer features plus show management capabilities
4. **Given** I am logged in as an Admin, **When** I view the navigation menu, **Then** I see all features including user management
5. **Given** I am logged in as a Producer, **When** I try to directly access an admin-only URL, **Then** I am redirected or shown an access denied message

---

### User Story 3 - Default Role Assignment for New Users (Priority: P3)

When new users register for the system, they should automatically be assigned the Producer role as the default, providing them with appropriate baseline access while maintaining security.

**Why this priority**: Ensures new users have a good onboarding experience with appropriate default permissions. Important for user experience but less critical than core role management.

**Independent Test**: Can be tested by registering a new user account and verifying they receive the Producer role and associated permissions automatically.

**Acceptance Scenarios**:

1. **Given** a new user completes registration, **When** their account is created, **Then** they are automatically assigned the Producer role
2. **Given** I am a newly registered user with Producer role, **When** I first log in, **Then** I can access shows, schedule, contacts, and profile features
3. **Given** I am a newly registered user with Producer role, **When** I try to access moderator or admin features, **Then** I am properly blocked from accessing them

---

### User Story 4 - Performer Profile Management (Priority: P2)

Producers need to create and manage detailed performer profiles to track their talent roster, including contact information, social media handles, and performance metrics. Each producer should only see their own performer profiles for privacy and organization.

**Why this priority**: This is core functionality for show management - producers need to track their performers. Essential for booking and relationship management.

**Independent Test**: Can be tested by creating performer profiles with various information levels and verifying proper data persistence and privacy isolation.

**Acceptance Scenarios**:

1. **Given** I am a Producer, **When** I create a performer profile with only a name, **Then** the profile is saved successfully with optional fields empty
2. **Given** I am a Producer, **When** I create a performer profile with full details (name, email, phone, Instagram, Facebook, Venmo), **Then** all information is saved and retrievable
3. **Given** I am a Producer, **When** I view my performer list, **Then** I see only performers I created and their associated metrics (bookings, last booking, bail count)
4. **Given** I am Producer A, **When** Producer B creates a performer profile, **Then** I cannot see or access that performer's information
5. **Given** I am a Producer, **When** I view a performer's profile, **Then** I can see their booking history, last performance date, and reliability metrics

---

### User Story 5 - Calendar-Based Show Management (Priority: P2)

Producers need a visual calendar interface to manage their shows with both month and week views, showing show timing and performer lineups for better scheduling coordination.

**Why this priority**: Visual scheduling is essential for show producers who manage multiple events. Calendar view is the industry standard for event management.

**Independent Test**: Can be tested by creating shows and viewing them in both calendar formats, verifying proper display of times and performer information.

**Acceptance Scenarios**:

1. **Given** I am a Producer with scheduled shows, **When** I switch to month view, **Then** I see all show titles and start times displayed on their respective calendar dates
2. **Given** I am a Producer with scheduled shows, **When** I switch to week view, **Then** I see shows organized by time with detailed performer lineups and booking status
3. **Given** I am viewing week view, **When** I look at a show, **Then** I can see which comedians are booked and their performance order
4. **Given** I am viewing calendar, **When** I click on a show, **Then** I can edit show details, manage performer lineup, and see booking confirmations
5. **Given** I am viewing calendar on mobile, **When** I navigate between views, **Then** the interface remains functional and readable

---

### User Story 6 - Contact List Import (Priority: P3)

Producers need to easily populate their performer database by importing existing contacts from email providers or other sources to avoid manual data entry.

**Why this priority**: Saves significant time for producers who already have performer contacts. Important for user onboarding and adoption.

**Independent Test**: Can be tested by importing contacts from various sources and verifying proper data mapping and duplicate handling.

**Acceptance Scenarios**:

1. **Given** I am a Producer with Gmail contacts, **When** I initiate contact import, **Then** I can authorize access and see my contacts available for import
2. **Given** I am importing contacts, **When** I select specific contacts to import, **Then** they are converted to performer profiles with proper field mapping
3. **Given** I am importing contacts, **When** duplicate contacts are detected, **Then** I am prompted to merge or skip duplicates
4. **Given** I complete contact import, **When** I view my performer list, **Then** imported performers appear with all available information properly mapped

---

### User Story 7 - Performer Booking Notifications (Priority: P3)

Producers need to send booking invitations to performers via email and SMS, with performers able to accept invitations and access show details through a dedicated booking page.

**Why this priority**: Streamlines the booking process and provides performers with professional booking experience. Important for workflow efficiency.

**Independent Test**: Can be tested by sending booking invitations and verifying performer experience through the acceptance flow.

**Acceptance Scenarios**:

1. **Given** I am a Producer booking a performer, **When** I send a booking invitation, **Then** the performer receives both email and SMS notifications with booking details
2. **Given** I am a Performer who received a booking invitation, **When** I click the invitation link, **Then** I see all show details including time, venue, lineup position, and requirements
3. **Given** I am on the booking acceptance page, **When** I accept the booking, **Then** I can add the event to my calendar via provided calendar link
4. **Given** I am accepting a booking, **When** I choose to join the show communication, **Then** I am directed to the configured group chat service
5. **Given** I am accepting a booking, **When** prompted to create a performer profile, **Then** I can optionally sign up for enhanced features while still confirming the booking

---

### User Story 8 - Role-Based Show Management Permissions (Priority: P4)

Different roles should have different levels of access to show management features - from view-only for Performers to full management for Moderators and Admins.

**Why this priority**: This implements the detailed permissions within the core show management functionality. Important for workflow but can be implemented after basic role system.

**Independent Test**: Can be tested by accessing show management features with different role accounts and verifying appropriate permissions.

**Acceptance Scenarios**:

1. **Given** I am logged in as a Performer, **When** I view the shows page, **Then** I can see shows but cannot create, edit, or delete them
2. **Given** I am logged in as a Producer, **When** I view the shows page, **Then** I can create, edit, and delete shows that I own
3. **Given** I am logged in as a Moderator, **When** I view the shows page, **Then** I can create, edit, and delete any shows in the system
4. **Given** I am logged in as a Producer, **When** I try to edit a show owned by another user, **Then** I receive an access denied message

---

### Edge Cases

#### Authorization Edge Cases
- What happens when an Admin tries to remove their own Admin role while being the last Admin in the system?
- How does the system handle role changes for users who are currently logged in?
- What happens when a user's role is changed while they are in the middle of an action that their new role doesn't permit?
- How does the system handle database connection issues during role assignment operations?

#### Performer Management Edge Cases
- What happens when a Producer tries to import contacts with duplicate performer names but different contact information?
- How does the system handle performer profile updates when the performer has pending booking invitations?
- What happens if a performer profile is deleted while they have confirmed future bookings?
- How does the system handle contact import failures or partial imports from external services?

#### Calendar & Booking Edge Cases
- What happens when shows overlap in time and calendar display becomes crowded?
- How does the system handle timezone differences for touring shows or remote performers?
- What happens when a performer accepts a booking invitation after the show has been cancelled?
- How does the system handle calendar integration failures when performers try to add events?
- What happens when booking notifications fail to deliver (bounced email, invalid phone number)?
- How does the system handle concurrent booking acceptances for the same performer slot?

#### Communication & Integration Edge Cases
- What happens when group chat service links become invalid or expire?
- How does the system handle performers who click booking links multiple times?
- What happens when external calendar services are temporarily unavailable during booking acceptance?
- How does the system handle performers who partially complete profile signup during booking acceptance?

## Requirements *(mandatory)*

### Functional Requirements

#### Core Authorization
- **FR-001**: System MUST provide four distinct user roles: Admin, Moderator, Performer, and Producer
- **FR-002**: System MUST assign Producer role as default for all new user registrations
- **FR-003**: Admin users MUST be able to view and manage all user roles through a dedicated user management page
- **FR-004**: System MUST prevent non-Admin users from accessing user management functionality
- **FR-005**: System MUST implement real-time role-based feature visibility in navigation and UI components
- **FR-006**: System MUST enforce role-based permissions at both client and server levels
- **FR-007**: System MUST log all role changes for audit purposes
- **FR-008**: System MUST prevent Admin users from removing their own Admin privileges if they are the last Admin
- **FR-009**: System MUST update user interface permissions immediately when roles change
- **FR-010**: System MUST integrate with existing Supabase authentication without breaking current functionality

#### Performer Profile Management
- **FR-011**: System MUST allow Producers to create performer profiles with name (required), email, phone, Instagram handle, Facebook profile, and Venmo handle
- **FR-012**: System MUST enforce privacy isolation - producers can only access performer profiles they created
- **FR-013**: System MUST track performer metrics including booking count, last booking date, and bail/no-show count
- **FR-014**: System MUST allow flexible profile creation with only name as minimum required field
- **FR-015**: System MUST maintain performer profile data integrity and prevent unauthorized access

#### Calendar & Show Management  
- **FR-016**: System MUST provide calendar interface with both month and week view modes
- **FR-017**: Month view MUST display show titles and start times on appropriate calendar dates
- **FR-018**: Week view MUST show shows organized by time with performer lineups and booking confirmations
- **FR-019**: System MUST allow calendar navigation and show editing from calendar interface
- **FR-020**: Calendar views MUST be fully functional on mobile devices

#### Contact Import & Integration
- **FR-021**: System MUST support contact import from email providers (Gmail, Outlook, etc.)
- **FR-022**: System MUST map imported contact fields to performer profile fields appropriately
- **FR-023**: System MUST handle duplicate contact detection and provide merge/skip options
- **FR-024**: System MUST preserve contact import privacy and security through proper OAuth flows

#### Booking & Notification System
- **FR-025**: System MUST send booking invitations via both email and SMS to performers
- **FR-026**: System MUST provide unique booking acceptance links with complete show information
- **FR-027**: Booking acceptance page MUST include calendar integration links for performer's personal calendar
- **FR-028**: System MUST provide group chat integration links configured by producer
- **FR-029**: System MUST offer optional performer profile signup during booking acceptance without requiring it
- **FR-030**: System MUST track booking invitation status (sent, opened, accepted, declined)

### Key Entities

#### Authorization Entities
- **User Role**: Enum type with values (producer, performer, moderator, admin), default producer, tracked in user profiles
- **User Management**: Administrative interface for viewing users and managing their role assignments
- **Role Permissions**: Definition of what features and actions each role can access
- **Audit Log**: Record of role changes including timestamp, admin user, affected user, old role, new role

#### Performer Management Entities
- **Performer Profile**: Name (required), email, phone, Instagram handle, Facebook profile, Venmo handle, associated with creator producer
- **Performer Metrics**: Booking count, last booking date, bail/no-show count, performance history
- **Contact Import**: Mapping between external contact sources and performer profile fields
- **Import Session**: Record of contact import attempts with source, success/failure counts, duplicate handling

#### Show & Calendar Entities  
- **Show Calendar**: Calendar interface supporting month/week views with show display logic
- **Show Schedule**: Enhanced show entity with performer lineup, booking confirmations, time management
- **Performer Lineup**: Ordered list of performers for a show with confirmation status and performance order
- **Calendar Event**: Integration points for external calendar systems (Google, Outlook, Apple)

#### Booking & Communication Entities
- **Booking Invitation**: Invitation record with unique link, performer contact info, show details, status tracking
- **Notification Delivery**: Email and SMS delivery tracking with open/click analytics
- **Booking Response**: Performer acceptance/decline with timestamp and optional feedback
- **Group Chat Integration**: Producer-configured communication channels with invitation links

### Role Permission Matrix

- **Producer**: Create/edit/delete own shows, full schedule access, full contacts access, profile management
- **Performer**: View all shows (read-only), full schedule access, full contacts access, profile management  
- **Moderator**: All Producer + Performer permissions, plus edit/delete any shows, view all user profiles
- **Admin**: All system permissions, plus user management, role assignment, system configuration

## Success Criteria *(mandatory)*

### Measurable Outcomes

#### Authorization Success Metrics
- **SC-001**: Admin users can successfully assign roles to other users within 30 seconds via user management page
- **SC-002**: Role-based navigation changes reflect within 1 second of role assignment
- **SC-003**: 100% of unauthorized access attempts to role-protected features are blocked
- **SC-004**: New users automatically receive Producer role upon registration with no manual intervention required
- **SC-005**: Role-based UI components load within 500ms on mobile devices
- **SC-006**: User management page displays correctly and functions on mobile screens (320px+)
- **SC-007**: Role assignment operations complete successfully 99.9% of the time under normal load

#### Performer Management Success Metrics
- **SC-008**: Producers can create performer profiles with minimum required information (name only) in under 15 seconds
- **SC-009**: Contact import completes for 100+ contacts within 2 minutes with proper duplicate handling
- **SC-010**: Performer profile privacy isolation maintains 100% - no cross-producer data access
- **SC-011**: Performer metrics update in real-time within 5 seconds of booking changes

#### Calendar & Show Management Success Metrics
- **SC-012**: Calendar view switches (month/week) complete within 500ms on mobile and desktop
- **SC-013**: Show information displays correctly in both calendar views with proper time alignment
- **SC-014**: Calendar interface remains fully functional on mobile screens down to 320px width
- **SC-015**: Calendar can display 50+ shows per month without performance degradation

#### Booking & Communication Success Metrics
- **SC-016**: Booking invitations send via email and SMS within 30 seconds of producer action
- **SC-017**: Booking acceptance page loads within 3 seconds from notification link click
- **SC-018**: Calendar integration links successfully add events to performer's personal calendar 95% of the time
- **SC-019**: Group chat integration redirects work correctly 100% of the time when configured
- **SC-020**: Optional performer profile signup completes successfully without disrupting booking acceptance flow
