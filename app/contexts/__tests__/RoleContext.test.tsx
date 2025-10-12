// RoleContext Unit Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';

// Mock the roleService before importing
const mockRoleService = {
  getUserRole: jest.fn(),
  hasRoleOrHigher: jest.fn(),
  subscribeToRoleChanges: jest.fn(),
  canAccessShow: jest.fn(),
  canManageUser: jest.fn(),
  assignRole: jest.fn()
};

jest.mock('../../services/roleService', () => ({
  roleService: mockRoleService,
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

const mockUseAuth = jest.fn(() => mockAuthContext);

jest.mock('../SupabaseAuthContext', () => ({
  useAuth: mockUseAuth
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
} from '../RoleContext';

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
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default mock return values
    mockRoleService.getUserRole.mockResolvedValue('producer');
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
    it('should provide default producer role when not authenticated', async () => {
      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('producer');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
        expect(screen.getByTestId('isProducer')).toHaveTextContent('true');
        expect(screen.getByTestId('isAdmin')).toHaveTextContent('false');
      });

      expect(mockRoleService.getUserRole).not.toHaveBeenCalled();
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
      mockRoleService.getUserRole.mockResolvedValueOnce('admin');

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('admin');
        expect(screen.getByTestId('isAdmin')).toHaveTextContent('true');
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
      });

      expect(mockRoleService.getUserRole).toHaveBeenCalledWith('user-123');
    });

    it('should handle role fetch errors gracefully', async () => {
      mockAuthContext.user = { id: 'user-123' };
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.isLoading = false;
      mockRoleService.getUserRole.mockRejectedValueOnce(new Error('Network error'));

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('producer');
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
      mockRoleService.getUserRole.mockResolvedValueOnce('producer');

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('role')).toHaveTextContent('producer');
      });

      // Simulate real-time role change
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
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('producer');

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('producer');
        });

        expect(result.current.hasPermission(PERMISSIONS.SHOW_CREATE)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_MANAGE_OWN)).toBe(true);
        expect(result.current.hasPermission(PERMISSIONS.USER_MANAGEMENT)).toBe(false);
        expect(result.current.hasPermission(PERMISSIONS.SHOW_MANAGE_ALL)).toBe(false);
      });

      it('should handle scope-based permissions correctly', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('moderator');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('moderator');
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
          expect(result.current.role).toBe('producer');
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
          expect(result.current.role).toBe('producer');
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
        mockRoleService.getUserRole.mockResolvedValueOnce('producer');

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.role).toBe('producer');
        });

        // Mock a different role for the refresh
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

        await act(async () => {
          await result.current.refreshRole();
        });

        expect(result.current.role).toBe('admin');
        expect(mockRoleService.getUserRole).toHaveBeenCalledTimes(2);
      });

      it('should set producer role when not authenticated', async () => {
        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await act(async () => {
          await result.current.refreshRole();
        });

        expect(result.current.role).toBe('producer');
        expect(mockRoleService.getUserRole).not.toHaveBeenCalled();
      });
    });

    describe('Role Boolean Properties', () => {
      it('should correctly set admin boolean', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('moderator');

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isAdmin).toBe(false);
          expect(result.current.isModerator).toBe(true);
          expect(result.current.isProducer).toBe(false);
          expect(result.current.isPerformer).toBe(false);
        });
      });

      it('should correctly set producer boolean', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('producer');

        const { result } = renderHook(() => useRole(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isAdmin).toBe(false);
          expect(result.current.isModerator).toBe(false);
          expect(result.current.isProducer).toBe(true);
          expect(result.current.isPerformer).toBe(false);
        });
      });

      it('should correctly set performer boolean', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('performer');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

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
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');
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
        mockRoleService.getUserRole.mockResolvedValueOnce('admin');

        const { result } = renderHook(() => useIsAdmin(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });

      it('useIsModerator should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('moderator');

        const { result } = renderHook(() => useIsModerator(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });

      it('useIsProducer should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('producer');

        const { result } = renderHook(() => useIsProducer(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current).toBe(true);
        });
      });

      it('useIsPerformer should return correct status', async () => {
        mockAuthContext.user = { id: 'user-123' };
        mockAuthContext.isAuthenticated = true;
        mockAuthContext.isLoading = false;
        mockRoleService.getUserRole.mockResolvedValueOnce('performer');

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
      mockRoleService.getUserRole.mockResolvedValueOnce('admin');

      const { result, rerender } = renderHook(() => useRole(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.role).toBe('admin');
      });

      // Simulate logout
      mockAuthContext.user = null;
      mockAuthContext.isAuthenticated = false;

      rerender();

      await waitFor(() => {
        expect(result.current.role).toBe('producer');
        expect(result.current.isLoading).toBe(false);
      });
    });
  });
});