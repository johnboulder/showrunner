// RoleService Unit Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

// Create comprehensive mock objects
const mockSupabaseQuery = {
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(), 
  update: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  single: jest.fn(),
  subscribe: jest.fn(() => ({
    unsubscribe: jest.fn()
  }))
};

const mockSupabase = {
  auth: {
    getUser: jest.fn().mockResolvedValue({
      data: { user: null },
      error: null
    }),
  },
  from: jest.fn(() => mockSupabaseQuery),
  rpc: jest.fn(),
  channel: jest.fn(() => ({
    on: jest.fn().mockReturnThis(),
    subscribe: jest.fn().mockReturnValue({
      unsubscribe: jest.fn()
    })
  }))
};


// Import after mocking
import { RoleService, PERMISSIONS } from '../role-service';

describe('RoleService', () => {
  let roleService: RoleService;

  beforeEach(() => {
    // Reset all mocks but don't use resetAllMocks which clears return values
    jest.clearAllMocks();
    
    // Reset mock return values to defaults
    mockSupabaseQuery.single.mockResolvedValue({
      data: null,
      error: null
    });
    
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: null
    });
    
    // Ensure from returns the query mock
    mockSupabase.from.mockReturnValue(mockSupabaseQuery);
    mockSupabase.rpc.mockResolvedValue({ data: null, error: null });
    
    // Create fresh instance with mock supabase client
    roleService = new RoleService(mockSupabase);
    
    // Clear any cached roles to prevent test interference
    roleService.clearCache();
  });

  describe('Constructor and Initialization', () => {
    it('should create a new instance of RoleService', () => {
      expect(roleService).toBeInstanceOf(RoleService);
    });

    it('should initialize with empty cache', () => {
      // Cache should be empty on initialization
      // This will be tested indirectly through getUserRole behavior
      expect(roleService).toBeDefined();
    });
  });

  describe('getUserRole Method', () => {
    describe('when user is not authenticated', () => {
      beforeEach(() => {
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: null },
          error: null
        });
      });

      it('should return default producer role', async () => {
        const role = await roleService.getUserRole();
        expect(role).toBe('producer');
      });

      it('should not query database when no user', async () => {
        await roleService.getUserRole();
        expect(mockSupabase.from).not.toHaveBeenCalled();
      });
    });

    describe('when user is authenticated', () => {
      const mockUserId = 'test-user-123';

      beforeEach(() => {
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: mockUserId } },
          error: null
        });
      });

      it('should query user_roles table with correct parameters', async () => {
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'admin' },
          error: null
        });

        await roleService.getUserRole();

        expect(mockSupabase.from).toHaveBeenCalledWith('user_roles');
        expect(mockSupabaseQuery.select).toHaveBeenCalledWith('role');
        expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('user_id', mockUserId);
        expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('is_active', true);
      });

      it('should return role from database when found', async () => {
        const expectedRole = 'moderator';
        mockSupabaseQuery.single.mockResolvedValueOnce({
          data: { role: expectedRole },
          error: null
        });

        const role = await roleService.getUserRole();
        expect(role).toBe(expectedRole);
      });

      it('should return producer role when database returns error', async () => {
        mockSupabaseQuery.single.mockResolvedValueOnce({
          data: null,
          error: { message: 'Database error' }
        });

        const role = await roleService.getUserRole();
        expect(role).toBe('producer');
      });

      it('should return producer role when no role data found', async () => {
        mockSupabaseQuery.single.mockResolvedValueOnce({
          data: null,
          error: null
        });

        const role = await roleService.getUserRole();
        expect(role).toBe('producer');
      });

      it('should handle database exceptions gracefully', async () => {
        mockSupabaseQuery.single.mockRejectedValueOnce(new Error('Network error'));

        const role = await roleService.getUserRole();
        expect(role).toBe('producer');
      });
    });

    describe('role caching behavior', () => {
      const mockUserId = 'cached-user-123';

      beforeEach(() => {
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: mockUserId } },
          error: null
        });
      });

      it('should cache role after first database call', async () => {
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'admin' },
          error: null
        });

        // First call
        const role1 = await roleService.getUserRole();
        // Second call (should use cache)
        const role2 = await roleService.getUserRole();

        expect(role1).toBe('admin');
        expect(role2).toBe('admin');
        expect(mockSupabase.from).toHaveBeenCalledTimes(1); // Only one DB call
      });
    });

    describe('with explicit userId parameter', () => {
      it('should query for specified user instead of current user', async () => {
        const targetUserId = 'target-user-456';
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'performer' },
          error: null
        });

        const role = await roleService.getUserRole(targetUserId);

        expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('user_id', targetUserId);
        expect(role).toBe('performer');
      });
    });
  });

  describe('hasPermission Method', () => {
    it('should return true for admin with USER_MANAGEMENT permission', async () => {
      // Setup admin user
      mockSupabase.auth.getUser.mockResolvedValue({
        data: { user: { id: 'admin-user' } },
        error: null
      });
      mockSupabaseQuery.single.mockResolvedValue({
        data: { role: 'admin' },
        error: null
      });

      const hasPermission = await roleService.hasPermission(PERMISSIONS.USER_MANAGEMENT);
      expect(hasPermission).toBe(true);
    });

    it('should return false for performer with USER_MANAGEMENT permission', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: { user: { id: 'performer-user' } },
        error: null
      });
      mockSupabaseQuery.single.mockResolvedValue({
        data: { role: 'performer' },
        error: null
      });

      const hasPermission = await roleService.hasPermission(PERMISSIONS.USER_MANAGEMENT);
      expect(hasPermission).toBe(false);
    });

    it('should return false when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: { user: null },
        error: null
      });

      const hasPermission = await roleService.hasPermission(PERMISSIONS.SHOW_CREATE);
      expect(hasPermission).toBe(false);
    });
  });

  describe('hasRoleOrHigher Method', () => {
    describe('role hierarchy validation', () => {
      it('should return true for admin with any required role', () => {
        expect(roleService.hasRoleOrHigher('admin', 'admin')).toBe(true);
        expect(roleService.hasRoleOrHigher('admin', 'moderator')).toBe(true);
        expect(roleService.hasRoleOrHigher('admin', 'producer')).toBe(true);
        expect(roleService.hasRoleOrHigher('admin', 'performer')).toBe(true);
      });

      it('should return correct hierarchy for moderator', () => {
        expect(roleService.hasRoleOrHigher('moderator', 'admin')).toBe(false);
        expect(roleService.hasRoleOrHigher('moderator', 'moderator')).toBe(true);
        expect(roleService.hasRoleOrHigher('moderator', 'producer')).toBe(true);
        expect(roleService.hasRoleOrHigher('moderator', 'performer')).toBe(true);
      });

      it('should return correct hierarchy for producer', () => {
        expect(roleService.hasRoleOrHigher('producer', 'admin')).toBe(false);
        expect(roleService.hasRoleOrHigher('producer', 'moderator')).toBe(false);
        expect(roleService.hasRoleOrHigher('producer', 'producer')).toBe(true);
        expect(roleService.hasRoleOrHigher('producer', 'performer')).toBe(true);
      });

      it('should return correct hierarchy for performer', () => {
        expect(roleService.hasRoleOrHigher('performer', 'admin')).toBe(false);
        expect(roleService.hasRoleOrHigher('performer', 'moderator')).toBe(false);
        expect(roleService.hasRoleOrHigher('performer', 'producer')).toBe(false);
        expect(roleService.hasRoleOrHigher('performer', 'performer')).toBe(true);
      });
    });
  });

  describe('assignRole Method', () => {
    describe('authentication checks', () => {
      it('should fail when user is not authenticated', async () => {
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: null },
          error: null
        });

        const result = await roleService.assignRole('target-user', 'admin');
        
        expect(result.data).toBeNull();
        expect(result.error).toEqual({ message: 'User not authenticated' });
      });
    });

    describe('permission checks', () => {
      it('should fail when user lacks USER_MANAGEMENT permission', async () => {
        // Setup producer user (lacks admin permissions)
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: 'producer-user' } },
          error: null
        });
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'producer' },
          error: null
        });

        const result = await roleService.assignRole('target-user', 'admin');
        
        expect(result.data).toBeNull();
        expect(result.error).toEqual({ 
          message: 'Permission denied: Only admins can assign roles' 
        });
      });
    });

    describe('self-demotion protection', () => {
      it('should prevent admin from demoting themselves', async () => {
        const adminUserId = 'admin-user-123';
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: adminUserId } },
          error: null
        });
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'admin' },
          error: null
        });

        const result = await roleService.assignRole(adminUserId, 'producer');
        
        expect(result.data).toBeNull();
        expect(result.error).toEqual({ 
          message: 'Cannot demote yourself from admin role' 
        });
      });

      it('should allow admin to maintain admin role', async () => {
        const adminUserId = 'admin-user-123';
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: adminUserId } },
          error: null
        });
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'admin' },
          error: null
        });

        // Mock successful role assignment via RPC
        const mockAssignmentResult = {
          id: 'assignment-123',
          user_id: adminUserId,
          role: 'admin',
          assigned_by: adminUserId,
          assigned_at: '2026-12-08T00:00:00Z',
          is_active: true,
          notes: 'Role confirmation'
        };
        mockSupabase.rpc.mockResolvedValueOnce({
          data: mockAssignmentResult,
          error: null
        });

        const result = await roleService.assignRole(adminUserId, 'admin', 'Role confirmation');
        
        // Should not trigger self-demotion error
        expect(result.error).not.toEqual({ 
          message: 'Cannot demote yourself from admin role' 
        });
      });

      it('should call admin_assign_user_role RPC when assigning producer role', async () => {
        const adminUserId = 'admin-user-123';
        const targetUserId = 'target-user-456';
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: adminUserId } },
          error: null
        });
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'admin' },
          error: null
        });
        mockSupabase.rpc.mockResolvedValueOnce({
          data: {
            id: 'role-row-1',
            user_id: targetUserId,
            role: 'producer',
            assigned_by: adminUserId,
            assigned_at: '2026-12-08T00:00:00Z',
            is_active: true,
            notes: 'Promoted to producer'
          },
          error: null
        });

        const result = await roleService.assignRole(targetUserId, 'producer', 'Promoted to producer');

        expect(mockSupabase.rpc).toHaveBeenCalledWith('admin_assign_user_role', {
          target_user_id: targetUserId,
          new_role: 'producer',
          role_notes: 'Promoted to producer',
        });
        expect(result.error).toBeNull();
        expect(result.data).toMatchObject({
          id: 'role-row-1',
          userId: targetUserId,
          role: 'producer',
          assignedBy: adminUserId,
          isActive: true,
          notes: 'Promoted to producer',
        });
      });

      it('should return RPC error cleanly when admin_assign_user_role fails', async () => {
        const adminUserId = 'admin-user-123';
        mockSupabase.auth.getUser.mockResolvedValue({
          data: { user: { id: adminUserId } },
          error: null
        });
        mockSupabaseQuery.single.mockResolvedValue({
          data: { role: 'admin' },
          error: null
        });
        mockSupabase.rpc.mockResolvedValueOnce({
          data: null,
          error: { message: 'Permission denied: admin role required' }
        });

        const result = await roleService.assignRole('target-user-456', 'producer');
        expect(result.data).toBeNull();
        expect(result.error).toEqual({ message: 'Permission denied: admin role required' });
      });
    });
  });

  describe('subscribeToRoleChanges Method', () => {
    beforeEach(() => {
      // Mock the channel chain properly
      const mockChannelChain = {
        on: jest.fn().mockReturnThis(),
        subscribe: jest.fn().mockReturnValue({ unsubscribe: jest.fn() })
      };
      mockSupabase.channel.mockReturnValue(mockChannelChain);
    });

    it('should create subscription for user role changes', () => {
      const userId = 'test-user-123';
      const callback = jest.fn();

      const subscription = roleService.subscribeToRoleChanges(userId, callback);

      expect(mockSupabase.channel).toHaveBeenCalledWith('role_changes');
      expect(subscription).toHaveProperty('unsubscribe');
      expect(typeof subscription.unsubscribe).toBe('function');
    });

    it('should return subscription with unsubscribe function', () => {
      const subscription = roleService.subscribeToRoleChanges('user-123', jest.fn());
      
      expect(subscription.unsubscribe).toBeDefined();
      expect(typeof subscription.unsubscribe).toBe('function');
    });
  });

  describe('Permission Constants', () => {
    it('should define all required permission constants', () => {
      expect(PERMISSIONS.USER_MANAGEMENT).toEqual({ resource: 'users', action: 'manage' });
      expect(PERMISSIONS.SHOW_CREATE).toEqual({ resource: 'shows', action: 'create' });
      expect(PERMISSIONS.SHOW_MANAGE_ALL).toEqual({ resource: 'shows', action: 'manage', scope: 'all' });
      expect(PERMISSIONS.SHOW_MANAGE_OWN).toEqual({ resource: 'shows', action: 'manage', scope: 'own' });
      expect(PERMISSIONS.PERFORMER_PROFILES_VIEW).toEqual({ resource: 'performer_profiles', action: 'view' });
      expect(PERMISSIONS.PERFORMER_PROFILES_MANAGE).toEqual({ resource: 'performer_profiles', action: 'manage' });
      expect(PERMISSIONS.CALENDAR_VIEW_ALL).toEqual({ resource: 'calendar', action: 'view', scope: 'all' });
      expect(PERMISSIONS.CALENDAR_MANAGE_OWN).toEqual({ resource: 'calendar', action: 'manage', scope: 'own' });
      expect(PERMISSIONS.CONTACTS_MANAGE).toEqual({ resource: 'contacts', action: 'manage' });
      expect(PERMISSIONS.NOTIFICATIONS_SEND).toEqual({ resource: 'notifications', action: 'send' });
    });
  });

  // ================================================
  // Multi-role support tests (006-org-producer-roles)
  // ================================================

  describe('getUserRoles Method', () => {
    describe('when user is not authenticated', () => {
      it('should return empty role set', async () => {
        mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

        const roles = await roleService.getUserRoles();

        expect(roles.globalRoles).toEqual([]);
        expect(roles.orgMemberships).toEqual([]);
        expect(roles.isProducer).toBe(false);
        expect(roles.isPerformer).toBe(false);
        expect(roles.isAdmin).toBe(false);
        expect(roles.isModerator).toBe(false);
      });
    });

    describe('when user has global roles only', () => {
      const mockUserId = 'global-roles-user';

      beforeEach(() => {
        mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: mockUserId } }, error: null });
      });

      it('should return performer global role with isPerformer true', async () => {
        // First from() call for user_roles returns performer
        const userRolesQuery = {
          select: jest.fn().mockReturnThis(),
          eq: jest.fn().mockReturnThis(),
          single: jest.fn(),
        };
        userRolesQuery.eq.mockReturnThis();
        // For user_roles query, resolve with array result (no single())
        const orgMembersQuery = {
          select: jest.fn().mockReturnThis(),
          eq: jest.fn().mockReturnThis(),
          single: jest.fn(),
        };
        orgMembersQuery.eq.mockReturnThis();

        let callCount = 0;
        mockSupabase.from.mockImplementation((table: string) => {
          if (table === 'user_roles') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [{ role: 'performer' }], error: null }),
                }),
              }),
            };
          }
          if (table === 'organization_members') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            };
          }
          return mockSupabaseQuery;
        });

        const roles = await roleService.getUserRoles(mockUserId);

        expect(roles.globalRoles).toEqual(['performer']);
        expect(roles.orgMemberships).toEqual([]);
        expect(roles.isPerformer).toBe(true);
        expect(roles.isProducer).toBe(false);
      });

      it('should return admin global role with isAdmin true', async () => {
        mockSupabase.from.mockImplementation((table: string) => {
          if (table === 'user_roles') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [{ role: 'admin' }], error: null }),
                }),
              }),
            };
          }
          if (table === 'organization_members') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            };
          }
          return mockSupabaseQuery;
        });

        const roles = await roleService.getUserRoles(mockUserId);

        expect(roles.isAdmin).toBe(true);
        expect(roles.isModerator).toBe(false);
      });

      it('should include producer global role and set isProducer true even with no org memberships', async () => {
        mockSupabase.from.mockImplementation((table: string) => {
          if (table === 'user_roles') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [{ role: 'producer' }], error: null }),
                }),
              }),
            };
          }
          if (table === 'organization_members') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            };
          }
          return mockSupabaseQuery;
        });

        const roles = await roleService.getUserRoles(mockUserId);

        expect(roles.globalRoles).toEqual(['producer']);
        expect(roles.isProducer).toBe(true);
        expect(roles.isPerformer).toBe(false);
      });
    });

    describe('when user has org memberships', () => {
      const mockUserId = 'org-member-user';

      beforeEach(() => {
        mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: mockUserId } }, error: null });
      });

      it('should return org memberships with isProducer true', async () => {
        mockSupabase.from.mockImplementation((table: string) => {
          if (table === 'user_roles') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            };
          }
          if (table === 'organization_members') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({
                    data: [
                      { org_id: 'org-1', role: 'producer-admin', organizations: { name: 'Org One' } },
                    ],
                    error: null,
                  }),
                }),
              }),
            };
          }
          return mockSupabaseQuery;
        });

        const roles = await roleService.getUserRoles(mockUserId);

        expect(roles.isProducer).toBe(true);
        expect(roles.orgMemberships).toEqual([
          { orgId: 'org-1', orgName: 'Org One', role: 'producer-admin' },
        ]);
      });
    });

    describe('when user has dual roles (global + org)', () => {
      const mockUserId = 'dual-role-user';

      beforeEach(() => {
        mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: mockUserId } }, error: null });
      });

      it('should return both global roles and org memberships', async () => {
        mockSupabase.from.mockImplementation((table: string) => {
          if (table === 'user_roles') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({ data: [{ role: 'performer' }], error: null }),
                }),
              }),
            };
          }
          if (table === 'organization_members') {
            return {
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  eq: jest.fn().mockResolvedValue({
                    data: [
                      { org_id: 'org-1', role: 'producer-admin', organizations: { name: 'Show Co' } },
                      { org_id: 'org-2', role: 'producer-user', organizations: { name: 'Comedy Club' } },
                    ],
                    error: null,
                  }),
                }),
              }),
            };
          }
          return mockSupabaseQuery;
        });

        const roles = await roleService.getUserRoles(mockUserId);

        expect(roles.isPerformer).toBe(true);
        expect(roles.isProducer).toBe(true);
        expect(roles.globalRoles).toEqual(['performer']);
        expect(roles.orgMemberships).toHaveLength(2);
      });
    });

    describe('error handling', () => {
      it('should return empty role set on error', async () => {
        mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'err-user' } }, error: null });
        mockSupabase.from.mockImplementation(() => {
          throw new Error('Database down');
        });

        const roles = await roleService.getUserRoles('err-user');

        expect(roles.globalRoles).toEqual([]);
        expect(roles.isProducer).toBe(false);
      });
    });
  });

  describe('hasOrgRole Method', () => {
    it('should return true when user has specified role in org', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: { role: 'producer-admin' }, error: null }),
              }),
            }),
          }),
        }),
      });

      const result = await roleService.hasOrgRole('org-1', 'producer-admin');
      expect(result).toBe(true);
    });

    it('should return false when user has different role in org', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: { role: 'producer-user' }, error: null }),
              }),
            }),
          }),
        }),
      });

      const result = await roleService.hasOrgRole('org-1', 'producer-admin');
      expect(result).toBe(false);
    });

    it('should return false when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
      const result = await roleService.hasOrgRole('org-1', 'producer-admin');
      expect(result).toBe(false);
    });
  });

  describe('isOrgMember Method', () => {
    it('should return true when user is an active member', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: { id: 'member-1' }, error: null }),
              }),
            }),
          }),
        }),
      });

      const result = await roleService.isOrgMember('org-1');
      expect(result).toBe(true);
    });

    it('should return false when user is not a member', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
              }),
            }),
          }),
        }),
      });

      const result = await roleService.isOrgMember('org-1');
      expect(result).toBe(false);
    });
  });

  describe('isOrgAdmin Method', () => {
    it('should return true when user is producer-admin', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: { role: 'producer-admin' }, error: null }),
              }),
            }),
          }),
        }),
      });

      const result = await roleService.isOrgAdmin('org-1');
      expect(result).toBe(true);
    });

    it('should return false when user is producer-user', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: { role: 'producer-user' }, error: null }),
              }),
            }),
          }),
        }),
      });

      const result = await roleService.isOrgAdmin('org-1');
      expect(result).toBe(false);
    });
  });
});
