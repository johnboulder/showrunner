# Implementation Tasks: Fine-Grained Authorization & User Management

**Feature Branch**: `002-fine-grained-authorization`  
**Generated**: 2025-10-10  
**Based on**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [research.md](./research.md), [quickstart.md](./quickstart.md)

**Tech Stack**: TypeScript, React Router 7, Supabase (PostgreSQL + Auth + Real-time), Bootstrap 5  
**Performance Goals**: <3s initial load, <500ms navigation, <1s real-time updates, 60fps mobile

## 🚀 **Implementation Advantage**

**GREAT NEWS**: Your existing codebase provides an excellent foundation! This significantly reduces implementation time:

### ✅ **What's Already Working (60% Complete)**
- **Complete Authentication System**: Supabase auth, password recovery, protected routes
- **Database Foundation**: RLS policies, user tables, show management schema  
- **Service Architecture**: Established patterns with showsService and configurationService
- **UI Framework**: Bootstrap 5, responsive design, authenticated navigation
- **Development Setup**: TypeScript, React Router 7, proper project structure

### ⚡ **Reduced Timeline** 
- **Original Estimate**: 6 weeks for complete implementation
- **With Existing Foundation**: 3-4 weeks for role system addition
- **Foundation Tasks**: Reduced from 7 days to 4.5 days
- **Implementation Risk**: Significantly lower due to proven architecture

### 🎯 **Focus Areas** 
The implementation will focus on **extending** rather than **building from scratch**:
1. Adding role tables to existing database schema
2. Extending existing services with role management  
3. Enhancing existing authentication context with role permissions
4. Building new UI components using established patterns

## Task Organization

### 🏗️ Foundation Tasks (Complete First - All Dependencies)

**STATUS**: 🔄 **PARTIALLY COMPLETE** - Building on existing foundation

#### ✅ **ALREADY IMPLEMENTED** - Existing Foundation
- ✅ Basic database schema with RLS policies (user_configurations, shows, show_instances)
- ✅ Complete Supabase authentication system with recovery flows
- ✅ ProtectedRoute component for authentication guards  
- ✅ Core services (showsService, configurationService)
- ✅ Bootstrap 5 responsive UI with authenticated navigation
- ✅ React Router 7 with TypeScript setup

#### F1: Role System Database Extension
**Duration**: 1 day (reduced from 2 days - building on existing schema)  
**Dependencies**: Existing database schema ✅  
**Assignee**: Backend Developer

**Description**: Extend existing database with role-specific tables and policies

**Tasks**:
- [ ] **F1.1**: Create `sql/03_role_system.sql` extending existing schema with user_roles and role_audit_log tables
- [ ] **F1.2**: Create `sql/04_performer_profiles.sql` with performer profiles and reviews tables  
- [ ] **F1.3**: Create `sql/05_calendar_permissions.sql` with calendar events and availability tables
- [ ] **F1.4**: Create `sql/06_contact_management.sql` with contacts and import tracking tables
- [ ] **F1.5**: Create `sql/07_notification_system.sql` with booking notifications and preferences
- [ ] **F1.6**: Implement Row Level Security (RLS) policies for all new tables (leveraging existing RLS patterns)
- [ ] **F1.7**: Create database indexes for performance optimization
- [ ] **F1.8**: Test RLS policies with sample data and different user roles

**Acceptance Criteria**:
- New tables integrate seamlessly with existing schema
- RLS policies prevent unauthorized data access in testing
- Database supports expected load (100 users, 500 shows, 1000 performers)  
- Migration preserves existing data and functionality
- All existing functionality remains working

**Testing**:
```sql
-- Verify existing tables still work
SELECT COUNT(*) FROM shows; -- Should return existing shows
-- Verify new role system works
INSERT INTO user_roles (user_id, role) VALUES ('test-user', 'admin');
SELECT * FROM user_roles WHERE user_id = 'different-user'; -- Should return empty
```

#### F2: Extended Service Layer
**Duration**: 2 days (reduced from 3 days - extending existing services)  
**Dependencies**: F1 (Database Schema), Existing services ✅  
**Assignee**: Full-stack Developer

**Description**: Extend existing service pattern with role, performer, and calendar management

**Tasks**:
- [ ] **F2.1**: Create `app/services/roleService.ts` implementing RoleService interface (following existing service patterns)
- [ ] **F2.2**: Create `app/services/performerService.ts` implementing PerformerService interface
- [ ] **F2.3**: Create `app/services/calendarService.ts` implementing CalendarService interface  
- [ ] **F2.4**: Create `app/services/contactService.ts` for contact import functionality
- [ ] **F2.5**: Create `app/services/notificationService.ts` for booking notifications
- [ ] **F2.6**: Implement role permission caching with 5-minute TTL (using existing Supabase patterns)
- [ ] **F2.7**: Add comprehensive error handling and logging (consistent with existing services)
- [ ] **F2.8**: Create service unit tests with >90% coverage

**Acceptance Criteria**:
- All service methods implement documented API contracts
- Services follow existing showsService/configurationService patterns
- Role caching reduces database queries by >80%
- Services handle Supabase connection failures gracefully (like existing services)
- Unit tests pass for all error scenarios and edge cases

#### F3: Enhanced Authentication Integration  
**Duration**: 1.5 days (reduced from 2 days - building on existing SupabaseAuthContext)  
**Dependencies**: F2 (Extended Services), Existing SupabaseAuthContext ✅  
**Assignee**: Frontend Developer  

**Description**: Enhance existing SupabaseAuthContext and ProtectedRoute with role-based permissions

**Tasks**:
- [ ] **F3.1**: Create `app/contexts/RoleContext.tsx` for role state management (integrating with existing SupabaseAuthContext)
- [ ] **F3.2**: Create `app/hooks/useRole.ts` with role checking utilities
- [ ] **F3.3**: Create `app/hooks/usePermission.ts` for permission validation
- [ ] **F3.4**: Enhance existing `ProtectedRoute.tsx` component with role requirements (adding to existing auth checks)
- [ ] **F3.5**: Add real-time role change subscription using existing Supabase subscription patterns
- [ ] **F3.6**: Enhance existing `NavBar.tsx` with role-based navigation (building on existing authenticated nav)
- [ ] **F3.7**: Add role assignment for new user registration (integrating with existing signup flow)
- [ ] **F3.8**: Create integration tests for enhanced authentication flows

**Acceptance Criteria**:
- Role system integrates seamlessly with existing authentication
- Role changes reflect in UI within 1 second  
- Protected routes correctly block unauthorized access (enhancing existing behavior)
- Navigation menu shows/hides items based on user role (extending existing auth nav)
- New users automatically receive producer role
- Real-time updates work across multiple browser sessions
- All existing authentication functionality remains working

---

## 📋 User Story Implementation Tasks

### Priority 1 (P1) - Critical Foundation

#### US1: Role Assignment by Admin
**User Story**: "An Admin user needs to assign roles to other users in the system to control what features they can access"  
**Duration**: 4 days  
**Dependencies**: F1, F2, F3 (All Foundation Tasks)  
**Success Criteria**: SC-001, SC-002, SC-003, SC-007

##### US1.1: User Management Interface
**Duration**: 2 days  
**Assignee**: Frontend Developer

**Tasks**:
- [ ] **US1.1.1**: Create `app/routes/admin.users.tsx` for user management page
- [ ] **US1.1.2**: Create `app/components/UserManagementPage.tsx` with user listing
- [ ] **US1.1.3**: Implement role assignment dropdown with confirmation dialogs
- [ ] **US1.1.4**: Add user search and filtering capabilities
- [ ] **US1.1.5**: Create role change audit trail display
- [ ] **US1.1.6**: Implement responsive design for mobile access
- [ ] **US1.1.7**: Add loading states and error handling

**Acceptance Criteria**:
- Admin can view all users with current roles
- Role changes save and reflect immediately
- Self-demotion prevention works correctly
- Non-admin users cannot access user management page
- Mobile interface works on screens 320px+ wide

**Testing**:
```typescript
// E2E Test Scenario
test('Admin assigns moderator role', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/users');
  await page.selectOption('[data-testid="role-select-user123"]', 'moderator');
  await page.click('[data-testid="save-role-user123"]');
  await expect(page.locator('.success-message')).toBeVisible();
});
```

##### US1.2: Role Management API
**Duration**: 1 day  
**Assignee**: Backend Developer

**Tasks**:
- [ ] **US1.2.1**: Implement role assignment endpoints per API contract
- [ ] **US1.2.2**: Add role change validation and business logic
- [ ] **US1.2.3**: Implement audit logging for all role changes
- [ ] **US1.2.4**: Add rate limiting for role assignment operations
- [ ] **US1.2.5**: Create admin permission validation middleware

**Acceptance Criteria**:
- Role assignment API follows documented contracts exactly
- Audit trail captures all required information
- Rate limiting prevents abuse (max 10 changes per minute)
- Only admins can modify user roles

##### US1.3: Integration Testing
**Duration**: 1 day  
**Assignee**: QA Engineer

**Tasks**:
- [ ] **US1.3.1**: Create comprehensive role assignment test suite
- [ ] **US1.3.2**: Test role change notifications and real-time updates
- [ ] **US1.3.3**: Verify cross-browser compatibility for admin interface
- [ ] **US1.3.4**: Performance test user management page with 100+ users
- [ ] **US1.3.5**: Security test unauthorized access attempts

---

### Priority 2 (P2) - Core Functionality

#### US2: Feature Visibility Based on Role  
**User Story**: "Users with different roles should see different navigation options and features based on their assigned permissions"  
**Duration**: 3 days  
**Dependencies**: US1 (Role Assignment)  
**Success Criteria**: SC-002, SC-005, SC-006

##### US2.1: Role-Based Navigation
**Duration**: 2 days  
**Assignee**: Frontend Developer

**Tasks**:
- [ ] **US2.1.1**: Enhance `NavBar.tsx` with role-based menu visibility
- [ ] **US2.1.2**: Create `RoleBasedComponent.tsx` wrapper for conditional rendering
- [ ] **US2.1.3**: Implement permission-based route protection  
- [ ] **US2.1.4**: Add access denied page with proper messaging
- [ ] **US2.1.5**: Create role-specific dashboard layouts
- [ ] **US2.1.6**: Implement mobile-responsive role navigation

**Acceptance Criteria**:
- Producer sees shows, schedule, contacts, profile only
- Performer sees shows (read-only), schedule, contacts, profile  
- Moderator sees all Producer/Performer features + show management
- Admin sees all features + user management
- Direct URL access to unauthorized features redirects properly

#### US4: Performer Profile Management
**User Story**: "Producers need to create and manage detailed performer profiles to track their talent roster"  
**Duration**: 5 days  
**Dependencies**: US2 (Role Navigation)  
**Success Criteria**: SC-008, SC-009, SC-010, SC-011

##### US4.1: Profile CRUD Operations  
**Duration**: 3 days  
**Assignee**: Full-stack Developer

**Tasks**:
- [ ] **US4.1.1**: Create `app/components/PerformerProfileCard.tsx` display component
- [ ] **US4.1.2**: Create `app/components/PerformerProfileForm.tsx` for editing
- [ ] **US4.1.3**: Implement `app/routes/performers.tsx` directory page
- [ ] **US4.1.4**: Create `app/routes/performers.$id.tsx` individual profile route
- [ ] **US4.1.5**: Add performer search and filtering functionality
- [ ] **US4.1.6**: Implement performer metrics tracking (bookings, bail count)
- [ ] **US4.1.7**: Add profile image upload with optimization

**Acceptance Criteria**:
- Minimal profile creation works (name only) in under 15 seconds  
- Full profile creation saves all fields correctly
- Profile privacy isolation prevents cross-producer access
- Performer metrics update real-time within 5 seconds

##### US4.2: Performer Review System
**Duration**: 2 days  
**Assignee**: Frontend Developer  

**Tasks**:
- [ ] **US4.2.1**: Create `app/components/PerformerReviews.tsx` display component
- [ ] **US4.2.2**: Create `app/components/ReviewForm.tsx` for submitting reviews
- [ ] **US4.2.3**: Implement rating aggregation and display
- [ ] **US4.2.4**: Add review filtering and pagination
- [ ] **US4.2.5**: Implement review validation (show connection required)

#### US5: Calendar-Based Show Management
**User Story**: "Producers need a visual calendar interface to manage their shows with both month and week views"  
**Duration**: 6 days  
**Dependencies**: US4 (Performer Profiles)  
**Success Criteria**: SC-012, SC-013, SC-014, SC-015

##### US5.1: Calendar Core Components
**Duration**: 3 days  
**Assignee**: Frontend Developer

**Tasks**:
- [ ] **US5.1.1**: Create `app/components/CalendarView.tsx` main calendar interface
- [ ] **US5.1.2**: Implement month view with show display
- [ ] **US5.1.3**: Implement week view with detailed performer lineups  
- [ ] **US5.1.4**: Add calendar navigation (prev/next month/week)
- [ ] **US5.1.5**: Create mobile-responsive calendar design
- [ ] **US5.1.6**: Implement touch gestures for mobile navigation
- [ ] **US5.1.7**: Add calendar performance optimization for 50+ shows

**Acceptance Criteria**:
- Calendar view switches complete within 500ms
- Month view shows show titles and start times on correct dates
- Week view displays shows by time with performer lineups
- Mobile calendar functions on 320px+ screens
- Calendar handles 50+ shows without performance issues

##### US5.2: Calendar Event Management
**Duration**: 2 days  
**Assignee**: Full-stack Developer

**Tasks**:
- [ ] **US5.2.1**: Create `app/components/EventForm.tsx` for creating/editing events
- [ ] **US5.2.2**: Implement drag-and-drop scheduling (desktop)
- [ ] **US5.2.3**: Add conflict detection and availability checking
- [ ] **US5.2.4**: Create recurring event functionality
- [ ] **US5.2.5**: Implement calendar export/sync with external calendars

##### US5.3: Mobile Calendar Optimization
**Duration**: 1 day  
**Assignee**: Mobile Developer

**Tasks**:
- [ ] **US5.3.1**: Optimize calendar rendering for mobile performance
- [ ] **US5.3.2**: Implement swipe gestures for navigation
- [ ] **US5.3.3**: Add touch-friendly event creation and editing
- [ ] **US5.3.4**: Create calendar widget for mobile dashboard

---

### Priority 3 (P3) - Enhanced Features

#### US3: Default Role Assignment for New Users
**User Story**: "New users should automatically be assigned the Producer role as the default"  
**Duration**: 1 day  
**Dependencies**: US1 (Role Assignment)  
**Success Criteria**: SC-004

**Tasks**:
- [ ] **US3.1**: Modify user registration flow to assign producer role
- [ ] **US3.2**: Create database trigger for automatic role assignment
- [ ] **US3.3**: Add role assignment confirmation in welcome email  
- [ ] **US3.4**: Create onboarding flow showing producer capabilities
- [ ] **US3.5**: Test role assignment across different registration methods

#### US6: Contact List Import
**User Story**: "Producers need to easily populate their performer database by importing existing contacts"  
**Duration**: 4 days  
**Dependencies**: US4 (Performer Profiles)  
**Success Criteria**: SC-009

##### US6.1: Import Interface
**Duration**: 2 days  
**Assignee**: Frontend Developer

**Tasks**:
- [ ] **US6.1.1**: Create `app/components/ContactImport.tsx` upload interface
- [ ] **US6.1.2**: Implement file drag-and-drop functionality
- [ ] **US6.1.3**: Add import progress tracking and status display
- [ ] **US6.1.4**: Create duplicate detection and merge interface
- [ ] **US6.1.5**: Implement import preview before processing

##### US6.2: Import Processing Engine
**Duration**: 2 days  
**Assignee**: Backend Developer

**Tasks**:
- [ ] **US6.2.1**: Implement CSV parsing with Papa Parse library
- [ ] **US6.2.2**: Add contact field mapping logic
- [ ] **US6.2.3**: Create duplicate detection algorithm
- [ ] **US6.2.4**: Implement batch processing for large imports
- [ ] **US6.2.5**: Add import job tracking and status updates

#### US7: SMS/Email Booking Notifications  
**User Story**: "Producers need to send booking invitations via SMS and email with unique booking links"  
**Duration**: 5 days  
**Dependencies**: US5 (Calendar Management)  
**Success Criteria**: SC-016, SC-017, SC-018, SC-019, SC-020

##### US7.1: Notification System
**Duration**: 3 days  
**Assignee**: Backend Developer

**Tasks**:
- [ ] **US7.1.1**: Create `app/services/notificationService.ts` implementation
- [ ] **US7.1.2**: Set up email notification templates
- [ ] **US7.1.3**: Implement SMS notification via Twilio integration  
- [ ] **US7.1.4**: Create unique booking link generation
- [ ] **US7.1.5**: Add notification delivery tracking
- [ ] **US7.1.6**: Implement notification preferences per user

##### US7.2: Booking Response Interface
**Duration**: 2 days  
**Assignee**: Frontend Developer

**Tasks**:
- [ ] **US7.2.1**: Create `app/routes/shows.book.tsx` booking acceptance page
- [ ] **US7.2.2**: Implement calendar integration links (Google, Apple, Outlook)
- [ ] **US7.2.3**: Add group chat integration redirection
- [ ] **US7.2.4**: Create optional performer profile signup flow
- [ ] **US7.2.5**: Implement booking response confirmation system

#### US8: Group Chat Integration
**User Story**: "Producers need to easily connect performers to group chat platforms for show coordination"  
**Duration**: 2 days  
**Dependencies**: US7 (Booking Notifications)  
**Success Criteria**: SC-019

**Tasks**:
- [ ] **US8.1**: Create group chat platform integration (WhatsApp, Telegram, Discord)  
- [ ] **US8.2**: Implement invitation link management per show
- [ ] **US8.3**: Add chat integration to booking acceptance flow
- [ ] **US8.4**: Create chat link validation and testing
- [ ] **US8.5**: Add analytics tracking for chat integration usage

---

## 🧪 Testing & Quality Assurance

### Testing Strategy by Priority

#### P1 Testing (Critical Path)
- **Unit Tests**: 95% coverage for role management and authentication
- **Integration Tests**: Complete user management workflow testing  
- **E2E Tests**: Admin role assignment and permission verification
- **Security Tests**: Unauthorized access prevention and RLS policy validation
- **Performance Tests**: Role checking response time < 50ms

#### P2 Testing (Core Features)  
- **Component Tests**: All performer profile and calendar components
- **API Tests**: Full API contract compliance verification
- **Mobile Tests**: Responsive design across device sizes 320px-1920px
- **Load Tests**: Calendar performance with 50+ concurrent events
- **User Acceptance**: Producer and performer workflow validation

#### P3 Testing (Enhanced Features)
- **Integration Tests**: Contact import with various file formats
- **Notification Tests**: Email/SMS delivery and tracking verification  
- **External API Tests**: Calendar integration and group chat redirection
- **Edge Case Tests**: Large file imports and notification failures

### Performance Benchmarks

| Feature | Target | Test Method |
|---------|--------|-------------|
| Role Check | < 50ms | Unit test with timer |
| User Management Load | < 2s | E2E test with 100 users |
| Calendar Rendering | < 1s | Performance profiler |
| Mobile Performance | 60fps | Chrome DevTools |
| Real-time Updates | < 1s | WebSocket latency test |

---

## 🚀 Deployment Strategy

**UPDATED** - Building on existing production-ready system:

### Phase 0: Current State ✅ 
**Already Deployed**: Authentication system, basic show management, responsive UI
**Status**: Production-ready foundation with users and data

### Phase 1: Role System Foundation (Week 1)
Deploy: Extended database schema, role services, enhanced authentication  
**Ready Gate**: All foundation tasks (F1-F3) complete and tested
**Risk**: Low - extending existing proven system

### Phase 2: Role Management Interface (Week 2)  
Deploy: User management interface, role assignment, enhanced navigation
**Ready Gate**: US1 complete with passing E2E tests
**Migration**: Existing users automatically assigned "producer" role

### Phase 3: Core Role Features (Week 3)
Deploy: Performer profiles, calendar interface, role-based visibility
**Ready Gate**: US2, US4, US5 complete with user acceptance testing
**Benefit**: Immediate value for existing users with enhanced capabilities

### Phase 4: Advanced Features (Week 4)
Deploy: Contact import, booking notifications, group chat integration  
**Ready Gate**: US3, US6, US7, US8 complete with full regression testing
**Enhancement**: Professional-grade features for growing user base

### Enhanced Rollback Strategy
- Database migration rollback scripts prepared for each phase (extending existing schema safely)
- Feature flags enabled for gradual rollout (10%, 50%, 100% users) 
- Role system can be disabled while preserving existing functionality
- Real-time monitoring for error rates and performance degradation
- Emergency rollback procedure documented and tested
- **Advantage**: Existing system continues working even if role features are disabled

---

## 🎯 **Implementation Priority Summary**

### **CRITICAL PATH** (Must Complete First - 4.5 days total):
1. **Database Extension** (1 day): Add role tables to existing schema
2. **Service Layer** (2 days): Create role/performer/calendar services following existing patterns  
3. **Auth Enhancement** (1.5 days): Extend existing SupabaseAuthContext with roles

### **HIGH VALUE** (Immediate User Benefit - 3 days total):
1. **US1: Admin Role Management** (2 days): User management interface for role assignment
2. **US2: Role-Based Navigation** (1 day): Enhanced navbar showing features by role

### **CORE FEATURES** (Professional Platform - 7 days total):  
1. **US4: Performer Profiles** (3 days): Complete profile management with reviews
2. **US5: Calendar Management** (3 days): Visual scheduling with role permissions
3. **US3: Auto Role Assignment** (1 day): New users get producer role

### **ADVANCED FEATURES** (Enterprise-Grade - 6 days total):
1. **US6: Contact Import** (2 days): CSV/email contact import system  
2. **US7: Booking Notifications** (3 days): SMS/email booking workflow
3. **US8: Group Chat Integration** (1 day): WhatsApp/Discord/Telegram connections

**Total Implementation Time**: ~20.5 days (4 weeks) vs original 30+ days (6 weeks)
**Confidence Level**: High - building on proven, working foundation

---

## 📊 Success Metrics & Monitoring

### Key Performance Indicators (KPIs)
- **User Adoption**: 80% of active users use new role-based features within 2 weeks
- **Performance**: 95% of role checks complete under 50ms  
- **Reliability**: 99.9% uptime for role management functionality
- **Mobile Usage**: 40% of calendar interactions happen on mobile devices
- **Feature Usage**: 60% of producers create performer profiles within first month

### Monitoring & Alerting
- Real-time error tracking for permission denied scenarios
- Performance monitoring for calendar rendering and role checks
- Usage analytics for feature adoption by role type  
- Security monitoring for unauthorized access attempts
- Database performance monitoring for RLS policy efficiency

### Success Criteria Validation
All 20 success criteria (SC-001 through SC-020) must pass automated testing before each deployment phase. Manual validation required for user experience and mobile responsiveness criteria.