# Research: Fine-Grained Authorization & User Management

**Feature**: Fine-Grained Authorization & User Management  
**Phase**: 0 (Research & Analysis)  
**Date**: 2025-10-10

## Technical Analysis

### Architecture Decision: Role-Based Access Control (RBAC)

**Decision**: Implement RBAC using Supabase Row Level Security (RLS) policies combined with application-level role checking.

**Rationale**: 
- Supabase RLS provides database-level security (defense in depth)
- Application-level role checks enable dynamic UI behavior
- Aligns with existing authentication infrastructure
- Cost-efficient (no additional auth services required)
- Supports real-time collaboration through Supabase subscriptions

**Alternatives Considered**:
- Attribute-Based Access Control (ABAC): Too complex for current requirements
- Policy-as-Code solutions: Would require additional infrastructure costs
- JWT-based permissions: Harder to revoke/update in real-time

### Role Hierarchy Design

```
Admin (highest privileges)
├── Full system access
├── User role management
├── All producer/moderator/performer capabilities
└── System configuration access

Moderator
├── Show management for all producers
├── Performer profile management
├── Schedule coordination across productions
└── All producer/performer capabilities

Producer (default role)
├── Create and manage own shows
├── Invite performers to shows
├── Manage show schedules
├── Contact management
└── Basic performer interaction

Performer (specialized role)
├── View assigned shows (read-only)
├── Manage own performer profile
├── Update availability calendar
├── Contact producers
└── Receive booking notifications
```

### Database Schema Strategy

**Core Tables**:
1. `user_roles` - User to role assignments with audit trail
2. `performer_profiles` - Extended profile data for performers
3. `show_permissions` - Granular show-level access control
4. `calendar_events` - Shared scheduling with role-based visibility
5. `contact_imports` - Track contact import jobs and conflicts
6. `booking_notifications` - Real-time notification queue

**RLS Policy Strategy**:
- Users can only modify their own profile data
- Role-based visibility for user lists and show access
- Audit trail for all role changes (Admin-only access)
- Performer profiles visible based on show collaboration

### Offline-First Implementation

**Challenge Resolution**: Address Principle IV compliance

**Strategy**:
1. **Role Permission Caching**: Store user role and permissions in localStorage with expiration
2. **Critical Data Sync**: Cache user lists, performer profiles, and recent schedules for offline access
3. **Conflict Resolution**: Implement optimistic updates with server reconciliation
4. **Offline Indicators**: Clear UI feedback when operating in offline mode

**Implementation**:
```typescript
// Role caching with expiration
interface CachedRole {
  role: UserRole;
  permissions: Permission[];
  cachedAt: number;
  expiresAt: number;
}

// Offline sync strategy
interface OfflineSync {
  pendingChanges: Change[];
  lastSyncAt: number;
  conflictResolution: 'server-wins' | 'manual-review';
}
```

### Real-Time Architecture

**Notification System**: Leverage Supabase real-time for:
- Role changes broadcast to affected users
- Booking confirmations and updates
- Calendar changes across collaborative teams
- Contact list updates from imports

**Performance Optimization**:
- Selective subscriptions based on user role
- Batch notification processing
- Client-side notification deduplication

### Mobile-First Responsive Strategy

**Calendar View**: 
- Desktop: Full monthly grid with drag-drop scheduling
- Tablet: Weekly view with swipe navigation  
- Mobile: Daily view with vertical scroll, tap interactions

**User Management**:
- Desktop: Full table with inline editing
- Mobile: Card-based layout with modal editing

**Performer Profiles**:
- Responsive grid system (Bootstrap 5)
- Image optimization for mobile bandwidth
- Progressive loading for large performer directories

### Cost Optimization Analysis

**Supabase Free Tier Impact**:
- Estimated database growth: +50MB for role system, profiles, notifications
- API calls: Role checks cached to minimize real-time queries
- Storage: Profile images stored as optimized webp format

**Bundle Size Impact**:
- New components: ~25KB additional JavaScript
- Role checking utilities: ~5KB
- Notification system: ~15KB
- Total estimated increase: ~45KB (acceptable within budget)

**Performance Budget**:
- Role checking: <50ms (cached lookup)
- User list loading: <2s for 100 users
- Calendar rendering: <1s for monthly view
- Mobile performance: 60fps maintained with virtualization

### Security Considerations

**Attack Vector Analysis**:
1. **Role Escalation**: Prevented by RLS policies and server-side validation
2. **Data Leakage**: User isolation enforced at database level
3. **Session Hijacking**: Existing JWT validation covers this threat
4. **CSRF Protection**: Supabase handles CSRF tokens automatically

**Audit Requirements**:
- All role changes logged with timestamp and actor
- Permission checks logged for compliance
- Failed access attempts tracked and alerted

### Integration Points

**Existing Systems**:
- Authentication: Builds on existing SupabaseAuthContext
- Navigation: Enhances existing NavBar component with role visibility
- Shows: Extends existing show management with role-based permissions
- Contacts: Integrates with existing contact management system

**External Dependencies**:
- CSV parsing library for contact import (Papa Parse - 35KB)
- Date manipulation for calendar (date-fns - already included)
- No new major dependencies required

## Risk Assessment

**High Risk**:
- RLS policy complexity could impact performance
- Real-time notifications may hit Supabase rate limits
- Calendar component performance on mobile devices

**Mitigation Strategies**:
- Comprehensive RLS policy testing before deployment
- Notification batching and rate limiting
- Calendar virtualization for large datasets
- Fallback to polling if real-time subscriptions fail

**Medium Risk**:
- Contact import conflicts and data quality
- Role transition edge cases (user changing roles while logged in)
- Mobile calendar usability

**Low Risk**:
- UI consistency with existing design system
- Bundle size within performance budget
- Cost efficiency within Supabase free tier

## Next Steps (Phase 1)

1. **Data Model Design**: Define exact database schema with RLS policies
2. **API Contracts**: Specify service interfaces and error handling
3. **Component Architecture**: Design reusable role-aware components
4. **Implementation Quickstart**: Step-by-step development guide

## Questions Resolved

- ✅ How to implement role-based permissions without additional auth service?
- ✅ Can calendar functionality work offline with cached data?
- ✅ Will real-time notifications work within cost constraints?
- ✅ How to maintain mobile performance with additional features?

**Research Complete** - Ready for Phase 1 Design