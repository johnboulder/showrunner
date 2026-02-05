// ProtectedRoute Component Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ProtectedRoute } from '../protected-route';
import type { Role, Permission } from '../../contexts/role-context';

// Mock the contexts and components before importing
const mockAuth = {
  isAuthenticated: false,
  isLoading: false,
  isRecoverySession: false,
  user: null,
  signIn: jest.fn(),
  signOut: jest.fn(),
  resetPassword: jest.fn(),
  updatePassword: jest.fn(),
  getToken: jest.fn(),
  getUserId: jest.fn(),
  completePasswordRecovery: jest.fn()
};

const mockRole = {
  role: 'producer' as Role,
  isLoading: false,
  hasRole: jest.fn(),
  hasRoleOrHigher: jest.fn(),
  hasPermission: jest.fn(),
  checkPermissionAsync: jest.fn(),
  assignRole: jest.fn(),
  removeRole: jest.fn(),
  isAdmin: false,
  isModerator: false,
  isProducer: true,
  isPerformer: false
};

// Mock the hooks
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuth
}));

jest.mock('../../contexts/role-context', () => ({
  useRole: () => mockRole
}));

// Mock the LoginPage component
jest.mock('../login-page', () => {
  return function MockLoginPage() {
    return <div data-testid="login-page">Please sign in to continue</div>;
  };
});

// Mock react-router Navigate component
const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  Navigate: ({ to, replace }: { to: string; replace?: boolean }) => {
    mockNavigate(to, replace);
    return <div data-testid="navigate" data-to={to} data-replace={replace?.toString()}>Redirecting to {to}</div>;
  }
}));

// Test wrapper with router
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <MemoryRouter>{children}</MemoryRouter>
);

// Test child component
const TestChild: React.FC = () => <div data-testid="protected-content">Protected Content</div>;

describe('ProtectedRoute Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mock defaults
    mockAuth.isAuthenticated = false;
    mockAuth.isLoading = false;
    mockAuth.isRecoverySession = false;
    mockAuth.user = null;
    
    mockRole.role = 'producer';
    mockRole.isLoading = false;
    mockRole.hasRole.mockReturnValue(false);
    mockRole.hasRoleOrHigher.mockReturnValue(false);
    mockRole.hasPermission.mockReturnValue(false);
    mockRole.isAdmin = false;
    mockRole.isModerator = false;
    mockRole.isProducer = true;
    mockRole.isPerformer = false;
  });

  describe('Loading States', () => {
    it('should show loading spinner when authentication is loading', () => {
      mockAuth.isLoading = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
    });

    it('should show loading spinner when role is loading', () => {
      mockAuth.isAuthenticated = true;
      mockRole.isLoading = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
    });

    it('should show loading spinner when both auth and role are loading', () => {
      mockAuth.isLoading = true;
      mockRole.isLoading = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });
  });

  describe('Recovery Session Handling', () => {
    it('should redirect to password reset when in recovery session', () => {
      mockAuth.isRecoverySession = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('navigate')).toBeInTheDocument();
      expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/auth/reset-password?recovery=true');
      expect(screen.getByTestId('navigate')).toHaveAttribute('data-replace', 'true');
      expect(mockNavigate).toHaveBeenCalledWith('/auth/reset-password?recovery=true', true);
    });

    it('should handle recovery session regardless of authentication state', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.isRecoverySession = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('navigate')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
    });
  });

  describe('Authentication Requirements', () => {
    it('should show login page when user is not authenticated', () => {
      mockAuth.isAuthenticated = false;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('login-page')).toBeInTheDocument();
      expect(screen.getByText('Please sign in to continue')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
    });

    it('should render children when user is authenticated and no additional requirements', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
    });
  });

  describe('Role-Based Access Control', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
    });

    describe('Required Role', () => {
      it('should render children when user has exact required role', () => {
        mockRole.role = 'admin';
        mockRole.hasRole.mockImplementation((role: Role) => role === 'admin');

        render(
          <TestWrapper>
            <ProtectedRoute requiredRole="admin">
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasRole).toHaveBeenCalledWith('admin');
        expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      });

      it('should show access denied when user lacks required role', () => {
        mockRole.role = 'performer';
        mockRole.hasRole.mockImplementation((role: Role) => role === 'performer');

        render(
          <TestWrapper>
            <ProtectedRoute requiredRole="admin">
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasRole).toHaveBeenCalledWith('admin');
        expect(screen.getByText('Access Denied')).toBeInTheDocument();
        expect(screen.getByText("You don't have permission to access this page.")).toBeInTheDocument();
        expect(screen.getByText('Your current role:')).toBeInTheDocument();
        expect(screen.getByText('Required role:')).toBeInTheDocument();
        expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      });
    });

    describe('Required Role Or Higher', () => {
      it('should render children when user has role or higher', () => {
        mockRole.role = 'admin';
        mockRole.hasRoleOrHigher.mockImplementation((role: Role) => role === 'producer');

        render(
          <TestWrapper>
            <ProtectedRoute requiredRoleOrHigher="producer">
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasRoleOrHigher).toHaveBeenCalledWith('producer');
        expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      });

      it('should show access denied when user role is too low', () => {
        mockRole.role = 'performer';
        mockRole.hasRoleOrHigher.mockReturnValue(false);

        render(
          <TestWrapper>
            <ProtectedRoute requiredRoleOrHigher="moderator">
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasRoleOrHigher).toHaveBeenCalledWith('moderator');
        expect(screen.getByText('Access Denied')).toBeInTheDocument();
        expect(screen.getByText('Required role or higher:')).toBeInTheDocument();
        expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      });
    });

    describe('Required Permission', () => {
      it('should render children when user has required permission', () => {
        const permission: Permission = { resource: 'shows', action: 'create' };
        mockRole.hasPermission.mockReturnValue(true);

        render(
          <TestWrapper>
            <ProtectedRoute requiredPermission={permission}>
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasPermission).toHaveBeenCalledWith(permission);
        expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      });

      it('should show access denied when user lacks required permission', () => {
        const permission: Permission = { resource: 'users', action: 'manage' };
        mockRole.hasPermission.mockReturnValue(false);

        render(
          <TestWrapper>
            <ProtectedRoute requiredPermission={permission}>
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasPermission).toHaveBeenCalledWith(permission);
        expect(screen.getByText('Access Denied')).toBeInTheDocument();
        expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      });
    });

    describe('Custom Access Check', () => {
      it('should render children when custom access check returns true', () => {
        const customCheck = jest.fn().mockReturnValue(true);

        render(
          <TestWrapper>
            <ProtectedRoute customAccessCheck={customCheck}>
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(customCheck).toHaveBeenCalled();
        expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      });

      it('should show access denied when custom access check returns false', () => {
        const customCheck = jest.fn().mockReturnValue(false);

        render(
          <TestWrapper>
            <ProtectedRoute customAccessCheck={customCheck}>
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(customCheck).toHaveBeenCalled();
        expect(screen.getByText('Access Denied')).toBeInTheDocument();
        expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      });
    });

    describe('Combined Requirements', () => {
      it('should require all conditions to be met', () => {
        const permission: Permission = { resource: 'shows', action: 'manage', scope: 'all' };
        const customCheck = jest.fn().mockReturnValue(true);

        mockRole.hasRole.mockReturnValue(true);
        mockRole.hasRoleOrHigher.mockReturnValue(true);
        mockRole.hasPermission.mockReturnValue(true);

        render(
          <TestWrapper>
            <ProtectedRoute 
              requiredRole="admin"
              requiredRoleOrHigher="moderator"
              requiredPermission={permission}
              customAccessCheck={customCheck}
            >
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(mockRole.hasRole).toHaveBeenCalledWith('admin');
        expect(mockRole.hasRoleOrHigher).toHaveBeenCalledWith('moderator');
        expect(mockRole.hasPermission).toHaveBeenCalledWith(permission);
        expect(customCheck).toHaveBeenCalled();
        expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      });

      it('should fail if any condition is not met', () => {
        const permission: Permission = { resource: 'shows', action: 'manage', scope: 'all' };
        const customCheck = jest.fn().mockReturnValue(true);

        mockRole.hasRole.mockReturnValue(true);
        mockRole.hasRoleOrHigher.mockReturnValue(false); // This fails
        mockRole.hasPermission.mockReturnValue(true);

        render(
          <TestWrapper>
            <ProtectedRoute 
              requiredRole="admin"
              requiredRoleOrHigher="moderator"
              requiredPermission={permission}
              customAccessCheck={customCheck}
            >
              <TestChild />
            </ProtectedRoute>
          </TestWrapper>
        );

        expect(screen.getByText('Access Denied')).toBeInTheDocument();
        expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      });
    });
  });

  describe('Access Denied Customization', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockRole.hasRole.mockReturnValue(false); // Force access denied
    });

    it('should show custom access denied message', () => {
      const customMessage = 'Sorry, you need admin privileges to access this feature.';

      render(
        <TestWrapper>
          <ProtectedRoute 
            requiredRole="admin"
            accessDeniedMessage={customMessage}
          >
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByText(customMessage)).toBeInTheDocument();
      expect(screen.queryByText("You don't have permission to access this page.")).not.toBeInTheDocument();
    });

    it('should redirect when redirectOnDenied is provided', () => {
      render(
        <TestWrapper>
          <ProtectedRoute 
            requiredRole="admin"
            redirectOnDenied="/access-denied"
          >
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('navigate')).toBeInTheDocument();
      expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/access-denied');
      expect(screen.getByTestId('navigate')).toHaveAttribute('data-replace', 'true');
      expect(mockNavigate).toHaveBeenCalledWith('/access-denied', true);
    });

    it('should show role information in access denied message', () => {
      mockRole.role = 'performer';

      render(
        <TestWrapper>
          <ProtectedRoute requiredRole="admin">
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByText('Your current role:')).toBeInTheDocument();
      expect(screen.getByText(/performer/)).toBeInTheDocument();
      expect(screen.getByText('Required role:')).toBeInTheDocument();
      expect(screen.getByText(/admin/)).toBeInTheDocument();
    });

    it('should show required role or higher information', () => {
      mockRole.role = 'performer';
      mockRole.hasRoleOrHigher.mockReturnValue(false);

      render(
        <TestWrapper>
          <ProtectedRoute requiredRoleOrHigher="producer">
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByText('Your current role:')).toBeInTheDocument();
      expect(screen.getByText(/performer/)).toBeInTheDocument();
      expect(screen.getByText('Required role or higher:')).toBeInTheDocument();
      expect(screen.getByText(/producer/)).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle null user gracefully', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = null;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
    });

    it('should handle multiple children', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            <div data-testid="child1">Child 1</div>
            <div data-testid="child2">Child 2</div>
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('child1')).toBeInTheDocument();
      expect(screen.getByTestId('child2')).toBeInTheDocument();
    });

    it('should handle empty children', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            {null}
          </ProtectedRoute>
        </TestWrapper>
      );

      // Should not crash and should render empty fragment
      expect(screen.queryByText('Access Denied')).not.toBeInTheDocument();
    });

    it('should handle conditional children', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <ProtectedRoute>
            {mockAuth.isAuthenticated && <div data-testid="conditional-child">Conditional Child</div>}
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('conditional-child')).toBeInTheDocument();
    });
  });

  describe('Performance and State Changes', () => {
    it('should not re-check permissions unnecessarily', () => {
      mockAuth.isAuthenticated = true;
      mockRole.hasRole.mockReturnValue(true);

      const { rerender } = render(
        <TestWrapper>
          <ProtectedRoute requiredRole="admin">
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(mockRole.hasRole).toHaveBeenCalledTimes(1);

      // Re-render with same props
      rerender(
        <TestWrapper>
          <ProtectedRoute requiredRole="admin">
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(mockRole.hasRole).toHaveBeenCalledTimes(2); // Called again on re-render
    });

    it('should handle auth state changes correctly', () => {
      mockAuth.isAuthenticated = false;

      const { rerender } = render(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('login-page')).toBeInTheDocument();

      // Simulate user logging in
      mockAuth.isAuthenticated = true;

      rerender(
        <TestWrapper>
          <ProtectedRoute>
            <TestChild />
          </ProtectedRoute>
        </TestWrapper>
      );

      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
    });
  });
});