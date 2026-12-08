// RoleContext Unit Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';

// Mock the roleService before importing
const mockRoleService = {
  getUserRole: jest.fn(),
  getUserRoles: jest.fn(),
  hasRoleOrHigher: jest.fn(),
  subscribeToRoleChanges: jest.fn(),
  canAccessShow: jest.fn(),
  canManageUser: jest.fn(),
  assignRole: jest.fn()
};

jest.mock('../../services/role-service', () => ({
  get roleService() { return mockRoleService; },
  PERMISSIONS: {
    USER_MANAGEMENT: { resource: 'users', action: 'manage' },
    SHOW_CREATE: { resource: 'shows', action: 'create' },
    SHOW_MANAGE_ALL: { resource: 'shows', action: 'manage', scope: 'all' },
    SHOW_MANAGE_OWN: { resource: 'shows', action: 'manage', scope: 'own' },
    PERFORMER_PROFILES_VIEW: { resource: 'performer_profiles', action: 'view' },
    PERFORMER_PROFILES_MANAGE: { resource: 'performer_profiles', action: 'manage' },
    CALENDAR_VIEW_ALL: { resource: 'calendar', action: 'view', scope: 'all' },
    CALENDAR_MANAGE_OWN: { resource: 'calendar', action: 'manage', scope: 'own' },
    CONTACTS_MANAGE: { resource: 'contacts', action: 'manage' },
    NOTIFICATIONS_SEND: { resource: 'notifications', action: 'send' }
  }
}));

// Mock the SupabaseAuthContext
interface MockAuthUser {
  id: string;
  email?: string;
}

const mockAuthContext = {
  user: null as MockAuthUser | null,
  isAuthenticated: false,
  isLoading: false
};

jest.mock('../supabase-auth-context', () => ({
  useAuth: () => mockAuthContext
}));

// Import after mocking
import {
  RoleProvider,
  useRole,
  usePermission,
  useHasRole,
  useHasRoleOrHigher,
  useIsAdmin,
  useIsModerator,
  useIsProducer,
  useIsPerformer,
  PERMISSIONS
} from '../role-context';
import type { OrgMembership } from '~/types/org-types';

// Test wrapper component
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <RoleProvider>{children}</RoleProvider>
);

// Test component for hook testing
const TestComponent: React.FC = () => {
  const role = useRole();
  return (
    <div>
      <div data-testid="role">{role.role}</div>
      <div data-testid="isLoading">{role.isLoading.toString()}</div>
      <div data-testid="isAdmin">{role.isAdmin.toString()}</div>
      <div data-testid="isModerator">{role.isModerator.toString()}</div>
      <div data-testid="isProducer">{role.isProducer.toString()}</div>
      <div data-testid="isPerformer">{role.isPerformer.toString()}</div>
    </div>
  );
};

describe('RoleContext', () => {
  // Helper to create a UserRoleSet from a single role for backward-compat tests
  const roleSet = (role: string, orgMemberships: OrgMembership[] = []) => ({
    globalRoles: ['admin', 'moderator', 'performer'].includes(role) ? [role] : [],
    orgMemberships,
    isProducer: orgMemberships.length > 0 || role === 'producer',
    isPerformer: role === 'performer',
    isAdmin: role === 'admin',
    isModerator: role === 'moderator',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default mock return values
    mockRoleService.getUserRole.mockResolvedValue('performer');
    mockRoleService.getUserRoles.mockResolvedValue(roleSet('performer'));
    mockRoleService.hasRoleOrHigher.mockReturnValue(false);
    mockRoleService.subscribeToRoleChanges.mockReturnValue({
      unsubscribe: jest.fn()
    });
    mockRoleService.canAccessShow.mockResolvedValue(false);
    mockRoleService.canManageUser.mockResolvedValue(false);
    mockRoleService.assignRole.mockResolvedValue({
      data: { id: '1', role: 'producer' },
      error: null
    });
    
    // Reset auth context to defaults
    mockAuthContext.user = null;
    mockAuthContext.isAuthenticated = false;
    mockAuthContext.isLoading = false;
  });

  describe('RoleProvider Initialization', () => {
    it('should provide default performer role when not authenticated', async () => {
      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('performer');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
        expect(screen.getByTestId('isProducer')).toHaveTextContent('false');
        expect(screen.getByTestId('isAdmin')).toHaveTextContent('false');
      });

      expect(mockRoleService.getUserRoles).not.toHaveBeenCalled();
    });

    it('should show loading state initially when authenticated', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = true;

      render(<TestComponent />, { wrapper: TestWrapper });

      expect(screen.getByTestId('isLoading')).toHaveTextContent('true');
    });

    it('should fetch user role when authenticated', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;
      mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('admin');
        expect(screen.getByTestId('isAdmin')).toHaveTextContent('true');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });

      expect(mockRoleService.getUserRoles).toHaveBeenCalledWith('user-123');
    });

    it('should handle role fetch errors gracefully', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;
      mockRoleService.getUserRoles.mockRejectedValueOnce(new Error('Network error'));

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('performer');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });

      expect(consoleSpy).toHaveBeenCalledWith('Error fetching user role:', expect.any(Error));
      consoleSpy.mockRestore();
    });
  });

  describe('Real-time Role Subscriptions', () => {
    it('should subscribe to role changes when authenticated', async () => {
      const mockUnsubscribe = jest.fn();
      mockRoleService.subscribeToRoleChanges.mockReturnValue({
        unsubscribe: mockUnsubscribe
      });

      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      const { unmount } = render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(mockRoleService.subscribeToRoleChanges).toHaveBeenCalledWith(
          'user-123',
          expect.any(Function)
        );
      });

      unmount();
      expect(mockUnsubscribe).toHaveBeenCalled();
    });

    it('should not subscribe when not authenticated', async () => {
      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(mockRoleService.subscribeToRoleChanges).not.toHaveBeenCalled();
      });
    });

    it('should update role when subscription callback is triggered', async () => {
      let subscriptionCallback: (role: any) => void;
      mockRoleService.subscribeToRoleChanges.mockImplementation((userId, callback) => {
        subscriptionCallback = callback;
        return { unsubscribe: jest.fn() };
      });

      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;
      mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('performer'));

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('performer');
      });

      // Simulate real-time role change — refreshRole will call getUserRoles again
      mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

      act(() => {
        subscriptionCallback!('admin');
      });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('admin');
        expect(screen.getByTestId('isAdmin')).toHaveTextContent('true');
      });
    });
  });

  describe('Permission Checking Functions', () => {
    describe('hasPermission', () => {
      it('should return false when not authenticated', () => {
        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        const hasPermission = result.current.hasPermission(PERMISSIONS.USER_MANAGEMENT);
        expect(hasPermission).toBe(false);
      });

      it('should check admin permissions correctly', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('admin');
        });

        expect(result.current.hasPermission(PERMISSIONS.USER_MANAGEMENT)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_MANAGE_ALL)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.PERFORMER_PROFILES_MANAGE)).toBe(true);
      });

      it('should check producer permissions correctly', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        // Producer permissions come from org membership; the backward-compat role is still 'performer'
        // but hasPermission uses the role field which gets producer permissions via getRolePermissions
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('performer'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('performer');
        });

        // Performer role has limited permissions
        expect(result.current.hasPermission(PERMISSIONS.SHOW_CREATE)).toBe(false);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_MANAGE_OWN)).toBe(false);
        expect(result.current.hasPermission(PERMISSIONS.USER_MANAGEMENT)).toBe(false);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_MANAGE_ALL)).toBe(false);
      });

      it('should handle scope-based permissions correctly', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('admin');
        });

        // Admin should have 'all' scope which matches 'own' scope requests
        expect(result.current.hasPermission(PERMISSIONS.CALENDAR_MANAGE_OWN)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.CALENDAR_VIEW_ALL)).toBe(true);
      });
    });

    describe('hasRole', () => {
      it('should correctly identify exact role matches', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('moderator'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('moderator');
        });

        expect(result.current.hasRole('moderator')).toBe(true);
        expect(result.current.hasRole('admin')).toBe(false);
        expect(result.current.hasRole('producer')).toBe(false);
      });
    });

    describe('hasRoleOrHigher', () => {
      it('should delegate to roleService.hasRoleOrHigher', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('moderator'));
        mockRoleService.hasRoleOrHigher.mockReturnValueOnce(true);

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('moderator');
        });

        const hasHigherRole = result.current.hasRoleOrHigher('producer');

        expect(mockRoleService.hasRoleOrHigher).toHaveBeenCalledWith('moderator', 'producer');
        expect(hasHigherRole).toBe(true);
      });
    });
  });

  describe('Async Permission Functions', () => {
    describe('canAccessShow', () => {
      it('should return false when not authenticated', async () => {
        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        const canAccess = await result.current.canAccessShow('show-123');
        expect(canAccess).toBe(false);
        expect(mockRoleService.canAccessShow).not.toHaveBeenCalled();
      });

      it('should delegate to roleService when authenticated', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.canAccessShow.mockResolvedValueOnce(true);

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('performer');
        });

        const canAccess = await result.current.canAccessShow('show-123');

        expect(mockRoleService.canAccessShow).toHaveBeenCalledWith('show-123', 'user-123');
        expect(canAccess).toBe(true);
      });
    });

    describe('canManageUser', () => {
      it('should return false when not authenticated', async () => {
        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        const canManage = await result.current.canManageUser('target-user');
        expect(canManage).toBe(false);
        expect(mockRoleService.canManageUser).not.toHaveBeenCalled();
      });

      it('should delegate to roleService when authenticated', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.canManageUser.mockResolvedValueOnce(true);

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('performer');
        });

        const canManage = await result.current.canManageUser('target-user');

        expect(mockRoleService.canManageUser).toHaveBeenCalledWith('target-user');
        expect(canManage).toBe(true);
      });
    });
  });

  describe('Role Assignment Function', () => {
    it('should successfully assign role', async () => {
      mockRoleService.assignRole.mockResolvedValueOnce({
        data: { id: '1', role: 'admin' },
        error: null
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      const response = await result.current.assignRole('user-123', 'admin', 'Promoted to admin');

      expect(mockRoleService.assignRole).toHaveBeenCalledWith('user-123', 'admin', 'Promoted to admin');
      expect(response).toEqual({ success: true });
    });

    it('should handle assignment errors from service', async () => {
      mockRoleService.assignRole.mockResolvedValueOnce({
        data: null,
        error: { message: 'Permission denied' }
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      const response = await result.current.assignRole('user-123', 'admin');

      expect(response).toEqual({ success: false, error: 'Permission denied' });
    });

    it('should handle unexpected exceptions', async () => {
      mockRoleService.assignRole.mockRejectedValueOnce(new Error('Network failure'));

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      const response = await result.current.assignRole('user-123', 'admin');

      expect(response).toEqual({ success: false, error: 'An unexpected error occurred' });
    });
  });

  describe('Utility Functions', () => {
    describe('refreshRole', () => {
      it('should refresh role from service', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('performer'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('performer');
        });

        // Mock a different role for the refresh
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        await act(async () => {
          await result.current.refreshRole();
        });

        expect(result.current.role).toBe('admin');
        expect(mockRoleService.getUserRoles).toHaveBeenCalledTimes(2);
      });

      it('should set performer role when not authenticated', async () => {
        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await act(async () => {
          await result.current.refreshRole();
        });

        expect(result.current.role).toBe('performer');
        expect(mockRoleService.getUserRoles).not.toHaveBeenCalled();
      });
    });

    describe('Role Boolean Properties', () => {
      it('should correctly set admin boolean', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isAdmin).toBe(true);
          expect(result.current.isModerator).toBe(false);
          expect(result.current.isProducer).toBe(false);
          expect(result.current.isPerformer).toBe(false);
        });
      });

      it('should correctly set moderator boolean', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('moderator'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isAdmin).toBe(false);
          expect(result.current.isModerator).toBe(true);
          expect(result.current.isProducer).toBe(false);
          expect(result.current.isPerformer).toBe(false);
        });
      });

      it('should correctly set producer boolean when user has org membership', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(
          roleSet('performer', [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-admin' }])
        );

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isAdmin).toBe(false);
          expect(result.current.isModerator).toBe(false);
          expect(result.current.isProducer).toBe(true);
          expect(result.current.isPerformer).toBe(true);
        });
      });

      it('should correctly set performer boolean', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('performer'));

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isAdmin).toBe(false);
          expect(result.current.isModerator).toBe(false);
          expect(result.current.isProducer).toBe(false);
          expect(result.current.isPerformer).toBe(true);
        });
      });
    });
  });

  describe('Convenience Hooks', () => {
    describe('usePermission', () => {
      it('should return correct permission status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        const { result } = renderHook(() => usePermission(PERMISSIONS.USER_MANAGEMENT), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });
    });

    describe('useHasRole', () => {
      it('should return correct role status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        const { result } = renderHook(() => useHasRole('admin'), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });
    });

    describe('useHasRoleOrHigher', () => {
      it('should return correct hierarchical role status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));
        mockRoleService.hasRoleOrHigher.mockReturnValueOnce(true);

        const { result } = renderHook(() => useHasRoleOrHigher('producer'), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });
    });

    describe('Specific Role Hooks', () => {
      it('useIsAdmin should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

        const { result } = renderHook(() => useIsAdmin(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });

      it('useIsModerator should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('moderator'));

        const { result } = renderHook(() => useIsModerator(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });

      it('useIsProducer should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(
          roleSet('performer', [{ orgId: 'org-1', orgName: 'Test', role: 'producer-admin' }])
        );

        const { result } = renderHook(() => useIsProducer(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });

      it('useIsPerformer should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('performer'));

        const { result } = renderHook(() => useIsPerformer(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });
    });
  });

  describe('Error Handling', () => {
    it('should throw error when useRole is used outside provider', () => {
      // Suppress console error for this test
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      expect(() => renderHook(() => useRole())).toThrow(
        'useRole must be used within a RoleProvider'
      );
      
      consoleSpy.mockRestore();
    });

    it('should handle auth state changes gracefully', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;
      mockRoleService.getUserRoles.mockResolvedValueOnce(roleSet('admin'));

      const { result, rerender } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.role).toBe('admin');
      });

      // Simulate logout
      mockAuthContext.user = null;
      mockAuthContext.isAuthenticated = false;

      rerender();

      await waitFor(() => {
        expect(result.current.role).toBe('performer');
        expect(result.current.isLoading).toBe(false);
      });
    });
  });

  describe('Multi-Role Support (orgMemberships)', () => {
    const defaultRoleSet = {
      globalRoles: [],
      orgMemberships: [],
      isProducer: false,
      isPerformer: false,
      isAdmin: false,
      isModerator: false,
    };

    const TestMultiRoleComponent: React.FC = () => {
      const role = useRole();
      return (
        <div>
          <div data-testid="role">{role.role}</div>
          <div data-testid="isLoading">{role.isLoading.toString()}</div>
          <div data-testid="isAdmin">{role.isAdmin.toString()}</div>
          <div data-testid="isModerator">{role.isModerator.toString()}</div>
          <div data-testid="isProducer">{role.isProducer.toString()}</div>
          <div data-testid="isPerformer">{role.isPerformer.toString()}</div>
          <div data-testid="orgMemberships">{JSON.stringify(role.orgMemberships)}</div>
        </div>
      );
    };

    it('should expose orgMemberships from getUserRoles', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      const memberships = [
        { orgId: 'org-1', orgName: 'Org One', role: 'producer-admin' as const },
        { orgId: 'org-2', orgName: 'Org Two', role: 'producer-user' as const },
      ];
      mockRoleService.getUserRoles.mockResolvedValueOnce({
        ...defaultRoleSet,
        orgMemberships: memberships,
        isProducer: true,
      });

      render(<TestMultiRoleComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('orgMemberships')).toHaveTextContent(JSON.stringify(memberships));
        expect(screen.getByTestId('isProducer')).toHaveTextContent('true');
      });
    });

    it('should set isProducer=true when user has org memberships', async () => {
      mockAuthContext.user = { id: 'user-456' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        ...defaultRoleSet,
        globalRoles: ['performer' as const],
        orgMemberships: [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-user' as const }],
        isProducer: true,
        isPerformer: true,
      });

      render(<TestMultiRoleComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('isProducer')).toHaveTextContent('true');
        expect(screen.getByTestId('isPerformer')).toHaveTextContent('true');
      });
    });

    it('should set isProducer=false when user has no org memberships', async () => {
      mockAuthContext.user = { id: 'user-789' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        ...defaultRoleSet,
        globalRoles: ['performer' as const],
        isPerformer: true,
      });

      render(<TestMultiRoleComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('isProducer')).toHaveTextContent('false');
        expect(screen.getByTestId('isPerformer')).toHaveTextContent('true');
      });
    });

    it('should support dual-role user (admin + org member)', async () => {
      mockAuthContext.user = { id: 'user-dual' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        globalRoles: ['admin' as const],
        orgMemberships: [{ orgId: 'org-1', orgName: 'Admin Org', role: 'producer-admin' as const }],
        isProducer: true,
        isPerformer: false,
        isAdmin: true,
        isModerator: false,
      });

      render(<TestMultiRoleComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('isAdmin')).toHaveTextContent('true');
        expect(screen.getByTestId('isProducer')).toHaveTextContent('true');
        expect(screen.getByTestId('isPerformer')).toHaveTextContent('false');
      });
    });

    it('should return empty orgMemberships when not authenticated', async () => {
      render(<TestMultiRoleComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('orgMemberships')).toHaveTextContent('[]');
        expect(screen.getByTestId('isProducer')).toHaveTextContent('false');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });
    });

    it('should handle getUserRoles error gracefully', async () => {
      mockAuthContext.user = { id: 'user-err' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;
      mockRoleService.getUserRoles.mockRejectedValueOnce(new Error('DB error'));

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(<TestMultiRoleComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('orgMemberships')).toHaveTextContent('[]');
        expect(screen.getByTestId('isProducer')).toHaveTextContent('false');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });

      consoleSpy.mockRestore();
    });

    it('should refresh orgMemberships when refreshRole is called', async () => {
      mockAuthContext.user = { id: 'user-refresh' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        ...defaultRoleSet,
        globalRoles: ['performer' as const],
        isPerformer: true,
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.isProducer).toBe(false);
        expect(result.current.orgMemberships).toEqual([]);
      });

      // After refresh, user now has org membership
      mockRoleService.getUserRoles.mockResolvedValueOnce({
        globalRoles: ['performer' as const],
        orgMemberships: [{ orgId: 'org-new', orgName: 'New Org', role: 'producer-user' as const }],
        isProducer: true,
        isPerformer: true,
        isAdmin: false,
        isModerator: false,
      });

      await act(async () => {
        await result.current.refreshRole();
      });

      expect(result.current.isProducer).toBe(true);
      expect(result.current.orgMemberships).toHaveLength(1);
      expect(result.current.orgMemberships[0].orgId).toBe('org-new');
    });

    it('should derive role === producer when user has producer global role and org membership', async () => {
      mockAuthContext.user = { id: 'producer-user-1' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        globalRoles: ['producer' as const],
        orgMemberships: [{ orgId: 'o1', orgName: 'Org', role: 'producer-admin' as const }],
        isProducer: true,
        isPerformer: false,
        isAdmin: false,
        isModerator: false,
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.role).toBe('producer');
        expect(result.current.isProducer).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_CREATE)).toBe(true);
      });
    });

    it('should derive role === producer when globalRoles is empty and user has org membership (isProducer true)', async () => {
      mockAuthContext.user = { id: 'producer-org-only' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        globalRoles: [],
        orgMemberships: [{ orgId: 'o1', orgName: 'Org', role: 'producer-user' as const }],
        isProducer: true,
        isPerformer: false,
        isAdmin: false,
        isModerator: false,
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.role).toBe('producer');
        expect(result.current.hasPermission(PERMISSIONS.SHOW_CREATE)).toBe(true);
      });
    });

    it('should combine producer and performer permissions when user has both roles', async () => {
      mockAuthContext.user = { id: 'dual-role-user' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        globalRoles: ['performer' as const],
        orgMemberships: [{ orgId: 'o1', orgName: 'Org', role: 'producer-admin' as const }],
        isProducer: true,
        isPerformer: true,
        isAdmin: false,
        isModerator: false,
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.hasPermission(PERMISSIONS.SHOW_CREATE)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.PERFORMER_PROFILES_VIEW)).toBe(true);
      });
    });

    it('should combine admin and producer permissions when admin also has org membership', async () => {
      mockAuthContext.user = { id: 'admin-producer-user' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;

      mockRoleService.getUserRoles.mockResolvedValueOnce({
        globalRoles: ['admin' as const],
        orgMemberships: [{ orgId: 'o1', orgName: 'Org', role: 'producer-admin' as const }],
        isProducer: true,
        isPerformer: false,
        isAdmin: true,
        isModerator: false,
      });

      const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.hasPermission(PERMISSIONS.USER_MANAGEMENT)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_CREATE)).toBe(true);
      });
    });
  });
});

