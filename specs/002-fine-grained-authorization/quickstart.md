# Implementation Quickstart: Fine-Grained Authorization & User Management

**Feature**: Fine-Grained Authorization & User Management  
**Phase**: 1 (Design)  
**Date**: 2025-10-10

## Development Sequence

### Phase 1: Core Role System (Week 1)

#### 1.1 Database Setup
```sql
-- Run in order:
sql/03_role_system.sql
sql/04_performer_profiles.sql  
sql/05_calendar_permissions.sql
sql/06_contact_management.sql
sql/07_notification_system.sql
```

#### 1.2 Core Services
1. **RoleService** (`app/services/roleService.ts`)
   - Implement role checking and assignment
   - Add permission validation
   - Set up RLS policy integration

2. **RoleContext** (`app/contexts/RoleContext.tsx`)
   - User role state management
   - Permission checking hooks
   - Real-time role updates

3. **Enhanced NavBar** (`app/components/NavBar.tsx`)
   - Role-based menu visibility
   - Admin user management link
   - Permission-aware navigation

#### 1.3 User Management Interface
1. **UserManagementPage** (`app/routes/admin.users.tsx`)
   - User listing with role display
   - Role assignment interface
   - Audit trail view

2. **Role checking utilities** (`app/hooks/useRole.ts`)
   - `useRole()` hook for current user role
   - `usePermission()` hook for permission checks
   - `useCanAccess()` hook for route protection

### Phase 2: Performer Profiles (Week 2)

#### 2.1 Profile Management
1. **PerformerService** (`app/services/performerService.ts`)
   - Profile CRUD operations
   - Search and filtering
   - Availability management

2. **Profile Components**
   - `PerformerProfileCard.tsx` - Display component
   - `PerformerProfileForm.tsx` - Edit interface
   - `PerformerDirectory.tsx` - Search and browse

3. **Profile Routes**
   - `/performers` - Directory page
   - `/performers/:id` - Individual profile
   - `/profile/performer` - Edit own profile

#### 2.2 Review System
1. **Review Components**
   - `PerformerReviews.tsx` - Display reviews
   - `ReviewForm.tsx` - Submit review
   - `RatingStars.tsx` - Rating display/input

### Phase 3: Calendar Integration (Week 3)

#### 3.1 Calendar Service
1. **CalendarService** (`app/services/calendarService.ts`)
   - Event CRUD operations
   - Availability checking
   - Recurring event logic

2. **Calendar Components**
   - `CalendarView.tsx` - Main calendar interface
   - `EventForm.tsx` - Create/edit events
   - `AvailabilityCheck.tsx` - Conflict detection

#### 3.2 Mobile Calendar
1. **Responsive Design**
   - Desktop: Full month grid
   - Tablet: Week view
   - Mobile: Day view with gestures

### Phase 4: Contact & Booking System (Week 4)

#### 4.1 Contact Import
1. **ContactService** (`app/services/contactService.ts`)
   - CSV/VCard parsing
   - Duplicate detection
   - Batch import processing

2. **Import Interface**
   - File upload component
   - Progress tracking
   - Conflict resolution

#### 4.2 Notification System
1. **NotificationService** (`app/services/notificationService.ts`)
   - Real-time notifications
   - Email/SMS integration
   - Booking workflow

## Technical Implementation Details

### Authentication Integration

```typescript
// Enhanced ProtectedRoute with role checking
interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: Role;
  requiredPermission?: Permission;
  fallback?: ReactNode;
}

export function ProtectedRoute({ 
  children, 
  requiredRole, 
  requiredPermission, 
  fallback 
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const { role, hasPermission } = useRole();
  
  if (loading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  
  if (requiredRole && role !== requiredRole && !isHigherRole(role, requiredRole)) {
    return fallback || <AccessDenied />;
  }
  
  if (requiredPermission && !hasPermission(requiredPermission)) {
    return fallback || <AccessDenied />;
  }
  
  return <>{children}</>;
}
```

### Role-Based Navigation

```typescript
// Enhanced NavBar with role visibility
export function NavBar() {
  const { role, hasPermission } = useRole();
  
  return (
    <nav className="navbar navbar-expand-lg">
      <div className="navbar-nav">
        <NavItem to="/shows" text="Shows" />
        <NavItem to="/schedule" text="Schedule" />
        <NavItem to="/contacts" text="Contacts" />
        
        {hasPermission(PERMISSIONS.PERFORMER_PROFILES_VIEW) && (
          <NavItem to="/performers" text="Performers" />
        )}
        
        {hasPermission(PERMISSIONS.USER_MANAGEMENT) && (
          <NavItem to="/admin/users" text="User Management" />
        )}
      </div>
    </nav>
  );
}
```

### Supabase RLS Integration

```typescript
// Role-aware Supabase client
export class RoleAwareSupabaseClient {
  private supabase: SupabaseClient;
  
  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }
  
  async getUsersByRole(role: Role, requesterId: string) {
    const { data, error } = await this.supabase
      .from('user_roles')
      .select(`
        user_id,
        role,
        assigned_at,
        profiles!inner(email, full_name)
      `)
      .eq('role', role)
      .eq('is_active', true);
      
    if (error) throw error;
    return data;
  }
  
  async assignRole(userId: string, role: Role, assignedBy: string) {
    // Deactivate existing roles
    await this.supabase
      .from('user_roles')
      .update({ is_active: false })
      .eq('user_id', userId);
    
    // Assign new role
    const { error } = await this.supabase
      .from('user_roles')
      .insert({
        user_id: userId,
        role: role,
        assigned_by: assignedBy,
        is_active: true
      });
      
    if (error) throw error;
  }
}
```

### Real-Time Updates

```typescript
// Real-time role change notifications
export function useRoleSubscription() {
  const { user } = useAuth();
  const { updateRole } = useRole();
  
  useEffect(() => {
    if (!user) return;
    
    const subscription = supabase
      .channel('role_changes')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'user_roles',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new.is_active) {
            updateRole(payload.new.role);
          }
        }
      )
      .subscribe();
    
    return () => {
      subscription.unsubscribe();
    };
  }, [user, updateRole]);
}
```

## Testing Strategy

### Unit Tests
```typescript
// Role service tests
describe('RoleService', () => {
  it('should assign role and log audit entry', async () => {
    const roleService = new RoleService(mockSupabase);
    await roleService.assignRole('user1', 'moderator', 'admin1');
    
    expect(mockSupabase.from).toHaveBeenCalledWith('user_roles');
    expect(mockSupabase.from).toHaveBeenCalledWith('role_audit_log');
  });
  
  it('should prevent self-demotion for admins', async () => {
    const roleService = new RoleService(mockSupabase);
    
    await expect(
      roleService.assignRole('admin1', 'producer', 'admin1')
    ).rejects.toThrow('Cannot demote yourself');
  });
});
```

### Integration Tests
```typescript
// User management flow test
describe('User Management Flow', () => {
  it('should complete role assignment workflow', async () => {
    render(<UserManagementPage />, { wrapper: AuthWrapper });
    
    // Find user in list
    const userRow = screen.getByText('john@example.com');
    
    // Change role
    const roleSelect = within(userRow.closest('tr')).getByRole('combobox');
    fireEvent.change(roleSelect, { target: { value: 'moderator' } });
    
    // Confirm change
    fireEvent.click(screen.getByText('Confirm'));
    
    // Verify update
    await waitFor(() => {
      expect(screen.getByText('Role updated successfully')).toBeInTheDocument();
    });
  });
});
```

### E2E Tests
```typescript
// Critical user workflow test
test('Admin can manage user roles', async ({ page }) => {
  await page.goto('/admin/users');
  
  // Verify admin access
  await expect(page.locator('h1')).toContainText('User Management');
  
  // Find test user
  await page.locator('input[placeholder="Search users"]').fill('testuser@example.com');
  
  // Change role
  await page.locator('[data-testid="role-select"]').selectOption('moderator');
  await page.locator('button:text("Save")').click();
  
  // Verify success
  await expect(page.locator('.alert-success')).toBeVisible();
});
```

## Performance Optimization

### Caching Strategy
```typescript
// Role permission caching
class RoleCache {
  private cache = new Map<string, CachedRole>();
  private TTL = 5 * 60 * 1000; // 5 minutes
  
  get(userId: string): CachedRole | null {
    const cached = this.cache.get(userId);
    if (!cached) return null;
    
    if (Date.now() > cached.expiresAt) {
      this.cache.delete(userId);
      return null;
    }
    
    return cached;
  }
  
  set(userId: string, role: Role, permissions: Permission[]) {
    this.cache.set(userId, {
      role,
      permissions,
      cachedAt: Date.now(),
      expiresAt: Date.now() + this.TTL
    });
  }
}
```

### Bundle Optimization
```javascript
// Lazy load admin components
const UserManagementPage = lazy(() => 
  import('../components/UserManagementPage')
);

const PerformerDirectory = lazy(() => 
  import('../components/PerformerDirectory')
);

// Route with code splitting
{
  path: '/admin/users',
  element: (
    <ProtectedRoute requiredRole="admin">
      <Suspense fallback={<PageSkeleton />}>
        <UserManagementPage />
      </Suspense>
    </ProtectedRoute>
  )
}
```

## Deployment Checklist

### Database Migration
- [ ] Run all SQL migration files in sequence
- [ ] Verify RLS policies are enabled and working
- [ ] Test with sample data and different user roles
- [ ] Confirm audit logging is functioning

### Application Deployment
- [ ] Deploy new components and services
- [ ] Verify role-based navigation works
- [ ] Test permission checking across all routes
- [ ] Confirm real-time updates are working

### Post-Deployment Testing
- [ ] Admin can assign/remove roles
- [ ] Role changes reflect immediately in UI
- [ ] Performer profiles display correctly
- [ ] Calendar permissions work as expected
- [ ] Mobile interface is responsive and functional

### Rollback Plan
- [ ] Database rollback scripts prepared
- [ ] Feature flags for gradual rollout
- [ ] Monitoring and alerting configured
- [ ] Emergency contact procedures documented

## Monitoring and Metrics

### Key Performance Indicators
- Role check response time < 50ms
- User management page load < 2s
- Calendar rendering < 1s
- Mobile performance 60fps maintained
- Real-time notification latency < 1s

### Error Tracking
- Failed permission checks
- Role assignment errors
- Real-time connection failures
- Mobile performance degradation
- Supabase rate limiting events

### Business Metrics
- User adoption by role type
- Feature usage by role
- Performer profile completion rates
- Calendar event creation rates
- Contact import success rates