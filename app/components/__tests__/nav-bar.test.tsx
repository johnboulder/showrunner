// NavBar Component Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { NavBar } from '../nav-bar';
import type { Role, Permission } from '../../contexts/role-context';

// Mock the contexts before importing
const mockAuth = {
  isAuthenticated: false,
  isLoading: false,
  user: null as any,
  signIn: jest.fn(),
  signOut: jest.fn(),
  isRecoverySession: false,
  resetPassword: jest.fn(),
  updatePassword: jest.fn(),
  getToken: jest.fn(),
  getUserId: jest.fn(),
  completePasswordRecovery: jest.fn()
};

const mockRole = {
  role: 'producer' as Role,
  isLoading: false,
  orgMemberships: [] as Array<{ orgId: string; orgName: string; role: 'producer-admin' | 'producer-user' }>,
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

const mockOrg = {
  activeOrg: null as { id: string; name: string } | null,
  organizations: [] as Array<{ id: string; name: string }>,
  setActiveOrg: jest.fn(),
  isLoading: false,
};

// Mock the hooks
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuth
}));

jest.mock('../../contexts/role-context', () => ({
  useRole: () => mockRole,
  PERMISSIONS: {
    PERFORMER_PROFILES_VIEW: { resource: 'performer-profiles', action: 'view' },
    USER_MANAGEMENT: { resource: 'users', action: 'manage' },
    SHOW_MANAGE_ALL: { resource: 'shows', action: 'manage', scope: 'all' },
    PERFORMER_PROFILES_MANAGE: { resource: 'performer-profiles', action: 'manage' }
  }
}));

jest.mock('../../contexts/org-context', () => ({
  useOrg: () => mockOrg,
}));

// Mock console.error for sign out error testing
const originalConsoleError = console.error;
const mockConsoleError = jest.fn();
console.error = mockConsoleError;

// Mock window.location for sign in redirect
const mockLocationAssign = jest.fn();
delete (window as any).location;
window.location = { ...window.location, href: '' } as any;

Object.defineProperty(window.location, 'href', {
  set: mockLocationAssign,
  get: () => '/',
  configurable: true
});

// Test wrapper with router and different initial paths
const TestWrapper: React.FC<{ children: React.ReactNode; initialPath?: string }> = ({ 
  children, 
  initialPath = '/' 
}) => (
  <MemoryRouter initialEntries={[initialPath]}>
    {children}
  </MemoryRouter>
);

describe('NavBar Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConsoleError.mockClear();
    
    // Reset mock defaults
    mockAuth.isAuthenticated = false;
    mockAuth.isLoading = false;
    mockAuth.user = null;
    mockAuth.signOut.mockResolvedValue(undefined);
    
    mockRole.role = 'producer';
    mockRole.isLoading = false;
    mockRole.orgMemberships = [];
    mockRole.hasPermission.mockReturnValue(false);
    mockRole.isAdmin = false;
    mockRole.isModerator = false;
    mockRole.isProducer = true;
    mockRole.isPerformer = false;
    mockOrg.activeOrg = null;
    mockOrg.organizations = [];
  });

  afterAll(() => {
    console.error = originalConsoleError;
  });

  describe('Basic Rendering', () => {
    it('should render navbar with brand', () => {
      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.getByText('Showrunner')).toBeInTheDocument();
      expect(screen.getByRole('navigation')).toBeInTheDocument();
    });

    it('should render responsive navbar toggle', () => {
      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: /toggle navigation/i })).toBeInTheDocument();
    });
  });

  describe('Authentication States', () => {
    describe('Unauthenticated State', () => {
      beforeEach(() => {
        mockAuth.isAuthenticated = false;
      });

      it('should show sign in button when not authenticated', () => {
        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
        expect(screen.queryByText('Shows')).not.toBeInTheDocument();
      });

      it('should show loading state on sign in button', () => {
        mockAuth.isLoading = true;

        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        const signInButton = screen.getByRole('button', { name: 'Signing in...' });
        expect(signInButton).toBeInTheDocument();
        expect(signInButton).toBeDisabled();
      });

      it('should navigate to login via React Router when sign in clicked', async () => {
        const user = userEvent.setup();
        const LocationProbe = () => {
          const loc = useLocation();
          return <div data-testid="current-location">{loc.pathname}</div>;
        };

        render(
          <TestWrapper>
            <NavBar />
            <LocationProbe />
          </TestWrapper>
        );

        await user.click(screen.getByRole('button', { name: 'Sign In' }));

        expect(screen.getByTestId('current-location')).toHaveTextContent('/login');
        expect(mockLocationAssign).not.toHaveBeenCalled();
      });

      it('should link brand to home page when not authenticated', () => {
        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        const brandLink = screen.getByRole('link', { name: 'Showrunner' });
        expect(brandLink).toHaveAttribute('href', '/');
      });
    });

    describe('Authenticated State', () => {
      beforeEach(() => {
        mockAuth.isAuthenticated = true;
        mockAuth.user = {
          id: 'user-123',
          email: 'test@example.com',
          user_metadata: { name: 'Test User' }
        };
      });

      it('should show navigation links when authenticated', () => {
        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        expect(screen.getByRole('link', { name: 'Shows' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
      });

      it('should show user dropdown when authenticated', () => {
        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        expect(screen.getByRole('button', { name: 'test@example.com' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Sign In' })).not.toBeInTheDocument();
      });

      it('should link brand to shows page when authenticated', () => {
        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        const brandLink = screen.getByRole('link', { name: 'Showrunner' });
        expect(brandLink).toHaveAttribute('href', '/shows/producing');
      });

      it('should handle user with no email gracefully', () => {
        mockAuth.user = {
          id: 'user-123',
          email: null,
          user_metadata: {}
        };

        render(
          <TestWrapper>
            <NavBar />
          </TestWrapper>
        );

        expect(screen.getByRole('button', { name: 'User' })).toBeInTheDocument();
      });
    });
  });

  describe('Role-Based Navigation', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {}
      };
    });

    it('should show user management link when user has user management permission', () => {
      mockRole.hasPermission.mockImplementation((permission: Permission) => 
        permission.resource === 'users' && permission.action === 'manage'
      );

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.getByRole('link', { name: 'User Management' })).toBeInTheDocument();
    });

    it('should hide role-restricted links when user lacks permissions', () => {
      mockRole.hasPermission.mockReturnValue(false);

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.queryByRole('link', { name: 'Performers' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'User Management' })).not.toBeInTheDocument();
    });
  });

  describe('Role Badge Display', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {}
      };
    });

    it('should display admin role badge with correct styling', () => {
      mockRole.role = 'admin';

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const badge = screen.getByText('Admin');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-danger');
    });

    it('should display moderator role badge with correct styling', () => {
      mockRole.role = 'moderator';

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const badge = screen.getByText('Moderator');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-warning');
    });

    it('should display producer role badge with correct styling', () => {
      mockRole.role = 'producer';

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const badge = screen.getByText('Producer');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-primary');
    });

    it('should display performer role badge with correct styling', () => {
      mockRole.role = 'performer';

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const badge = screen.getByText('Performer');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-success');
    });

    it('should display unknown role with secondary styling', () => {
      mockRole.role = 'unknown' as Role;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const badge = screen.getByText('Unknown');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-secondary');
    });
  });

  describe('User Dropdown Menu', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'admin@example.com',
        user_metadata: {}
      };
    });

    it('should show profile settings in dropdown', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'admin@example.com' }));
      
      expect(screen.getByRole('link', { name: 'Profile Settings' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sign Out' })).toBeInTheDocument();
    });

    it('should show admin section for admin users', async () => {
      const user = userEvent.setup();
      mockRole.isAdmin = true;
      mockRole.hasPermission.mockImplementation((permission: Permission) => 
        permission.resource === 'users' && permission.action === 'manage'
      );

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'admin@example.com' }));
      
      expect(screen.getByText('Administration')).toBeInTheDocument();
      const userMgmtLinks = screen.getAllByRole('link', { name: 'User Management' });
      expect(userMgmtLinks).toHaveLength(2); // One in nav, one in dropdown
    });

    it('should not show dead admin links or empty Administration header for moderator users', async () => {
      const user = userEvent.setup();
      mockRole.isModerator = true;
      mockRole.hasPermission.mockImplementation((permission: Permission) => 
        permission.resource === 'shows' && permission.action === 'manage' && permission.scope === 'all'
      );

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'admin@example.com' }));
      
      expect(screen.queryByText('Administration')).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'All Shows Management' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Performer Management' })).not.toBeInTheDocument();
    });

    it('should hide admin section for regular users', async () => {
      const user = userEvent.setup();
      mockRole.isAdmin = false;
      mockRole.isModerator = false;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'admin@example.com' }));
      
      expect(screen.queryByText('Administration')).not.toBeInTheDocument();
    });

    it('should not render dead /admin/shows or /admin/performers links even for admin', async () => {
      const user = userEvent.setup();
      mockRole.isAdmin = true;
      mockRole.hasPermission.mockReturnValue(true);

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'admin@example.com' }));
      
      expect(screen.queryByRole('link', { name: 'All Shows Management' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Performer Management' })).not.toBeInTheDocument();
    });
  });

  describe('Sign Out Functionality', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {}
      };
    });

    it('should call signOut when sign out clicked', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'test@example.com' }));
      await user.click(screen.getByRole('button', { name: 'Sign Out' }));

      expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
    });

    it('should handle sign out errors gracefully', async () => {
      const user = userEvent.setup();
      const signOutError = new Error('Sign out failed');
      mockAuth.signOut.mockRejectedValue(signOutError);

      // Temporarily override the global console error to capture the specific call
      const originalGlobalError = console.error;
      const localMockError = jest.fn();
      console.error = localMockError;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'test@example.com' }));
      await user.click(screen.getByRole('button', { name: 'Sign Out' }));

      await waitFor(() => {
        expect(localMockError).toHaveBeenCalledWith('Sign out failed:', signOutError);
      });

      // Restore the original console.error
      console.error = originalGlobalError;
    });
  });

  describe('Active Navigation States', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {}
      };
    });

    it('should mark shows nav link as active on shows page', () => {
      render(
        <TestWrapper initialPath="/shows">
          <NavBar />
        </TestWrapper>
      );

      const showsLink = screen.getByRole('link', { name: 'Shows' });
      expect(showsLink).toHaveClass('active');
    });

    it('should mark profile nav link as active on profile page', () => {
      render(
        <TestWrapper initialPath="/profile">
          <NavBar />
        </TestWrapper>
      );

      const profileLink = screen.getByRole('link', { name: 'Profile' });
      expect(profileLink).toHaveClass('active');
    });

    it('should mark user management nav link as active when visible and on admin users page', () => {
      mockRole.hasPermission.mockImplementation((permission: Permission) => 
        permission.resource === 'users' && permission.action === 'manage'
      );

      render(
        <TestWrapper initialPath="/admin/users">
          <NavBar />
        </TestWrapper>
      );

      const userMgmtLink = screen.getByRole('link', { name: 'User Management' });
      expect(userMgmtLink).toHaveClass('active');
    });

    it('should not mark any nav links as active on unknown page', () => {
      render(
        <TestWrapper initialPath="/unknown">
          <NavBar />
        </TestWrapper>
      );

      expect(screen.getByRole('link', { name: 'Shows' })).not.toHaveClass('active');
      expect(screen.getByRole('link', { name: 'Profile' })).not.toHaveClass('active');
    });
  });

  describe('Demo and Development Links', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {}
      };
    });

    it('should show role demo link', () => {
      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.getByRole('link', { name: 'Role Demo' })).toBeInTheDocument();
    });

    it('should mark role demo link as active on role demo page', () => {
      render(
        <TestWrapper initialPath="/role-demo">
          <NavBar />
        </TestWrapper>
      );

      const roleDemoLink = screen.getByRole('link', { name: 'Role Demo' });
      expect(roleDemoLink).toHaveClass('active');
    });
  });

  describe('Responsive Behavior', () => {
    it('should have proper Bootstrap classes for responsive behavior', () => {
      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const navbar = screen.getByRole('navigation');
      expect(navbar).toHaveClass('navbar', 'navbar-dark', 'navbar-expand-lg', 'bg-dark', 'mb-4');
      
      const toggleButton = screen.getByRole('button', { name: /toggle navigation/i });
      expect(toggleButton).toHaveClass('navbar-toggler');
    });

    it('should have collapsible navigation content', () => {
      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const collapse = screen.getByRole('navigation').querySelector('.navbar-collapse');
      expect(collapse).toBeInTheDocument();
      expect(collapse).toHaveAttribute('id', 'basic-navbar-nav');
    });
  });

  describe('Edge Cases and Accessibility', () => {
    it('should handle missing user object gracefully', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = null;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      // The dropdown button exists but with empty text when user is null
      const dropdown = screen.getByRole('button', { name: '' });
      expect(dropdown).toBeInTheDocument();
      expect(dropdown).toHaveAttribute('id', 'user-dropdown');
    });

    it('should have proper ARIA attributes', () => {
      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const toggleButton = screen.getByRole('button', { name: /toggle navigation/i });
      expect(toggleButton).toHaveAttribute('aria-controls', 'basic-navbar-nav');
    });

    it('should handle empty user metadata', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: null
      };

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'test@example.com' })).toBeInTheDocument();
    });
  });

  describe('Removed Navigation Links (US3)', () => {
    it('should not render a Schedule nav link', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.queryByText('Schedule')).not.toBeInTheDocument();
    });

    it('should not render a Contacts nav link', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.queryByText('Contacts')).not.toBeInTheDocument();
    });

    it('should not render a Performers nav link', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };
      mockRole.hasPermission.mockReturnValue(true); // grant all permissions

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      expect(screen.queryByText('Performers')).not.toBeInTheDocument();
    });
  });

  describe('Role-Aware Shows Navigation (US3)', () => {
    it('should render Shows dropdown for dual-role users', async () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };
      mockRole.isProducer = true;
      mockRole.isPerformer = true;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      // Should have a dropdown, not a direct link
      const showsDropdown = screen.getByText('Shows');
      expect(showsDropdown).toBeInTheDocument();
      // Click to open dropdown
      await act(async () => {
        showsDropdown.click();
      });
      await waitFor(() => {
        expect(screen.getByText('Producing')).toBeInTheDocument();
        expect(screen.getByText('Performing')).toBeInTheDocument();
      });
    });

    it('should render direct link to /shows/producing for producer-only users', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };
      mockRole.isProducer = true;
      mockRole.isPerformer = false;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const showsLink = screen.getByText('Shows');
      expect(showsLink.closest('a')).toHaveAttribute('href', '/shows/producing');
    });

    it('should render direct link to /shows/performing for performer-only users', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };
      mockRole.isProducer = false;
      mockRole.isPerformer = true;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const showsLink = screen.getByText('Shows');
      expect(showsLink.closest('a')).toHaveAttribute('href', '/shows/performing');
    });

    it('should render link to /shows landing page for admin/no-role users', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'user-123', email: 'test@example.com' };
      mockRole.isProducer = false;
      mockRole.isPerformer = false;
      mockRole.isAdmin = true;

      render(
        <TestWrapper>
          <NavBar />
        </TestWrapper>
      );

      const showsLink = screen.getByText('Shows');
      expect(showsLink.closest('a')).toHaveAttribute('href', '/shows/producing');
    });
  });

  describe('Organization Dropdown Links & Role Regression Matrix', () => {
    it('shows Organization Members and Organization Settings for producer-admin of activeOrg', async () => {
      const user = userEvent.setup();
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'u1', email: 'pa@test.com' };
      mockRole.role = 'producer';
      mockRole.isProducer = true;
      mockRole.orgMemberships = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-admin' }];
      mockOrg.activeOrg = { id: 'org-1', name: 'Test Org' };

      render(<TestWrapper><NavBar /></TestWrapper>);

      expect(screen.getByText('Producer')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'pa@test.com' }));

      expect(screen.getByRole('link', { name: 'Organization Members' })).toHaveAttribute('href', '/org/org-1/members');
      expect(screen.getByRole('link', { name: 'Organization Settings' })).toHaveAttribute('href', '/org/org-1/settings');
    });

    it('shows Organization Members but hides Organization Settings for producer-user of activeOrg', async () => {
      const user = userEvent.setup();
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'u2', email: 'pu@test.com' };
      mockRole.role = 'producer';
      mockRole.isProducer = true;
      mockRole.orgMemberships = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-user' }];
      mockOrg.activeOrg = { id: 'org-1', name: 'Test Org' };

      render(<TestWrapper><NavBar /></TestWrapper>);

      await user.click(screen.getByRole('button', { name: 'pu@test.com' }));

      expect(screen.getByRole('link', { name: 'Organization Members' })).toHaveAttribute('href', '/org/org-1/members');
      expect(screen.queryByRole('link', { name: 'Organization Settings' })).not.toBeInTheDocument();
    });

    it('shows Organization Settings for global admin even without producer-admin membership', async () => {
      const user = userEvent.setup();
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'u3', email: 'admin@test.com' };
      mockRole.role = 'admin';
      mockRole.isAdmin = true;
      mockRole.hasPermission.mockImplementation((p: Permission) => p.resource === 'users' && p.action === 'manage');
      mockOrg.activeOrg = { id: 'org-1', name: 'Test Org' };

      render(<TestWrapper><NavBar /></TestWrapper>);

      expect(screen.getByText('Admin')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'admin@test.com' }));

      expect(screen.getByRole('link', { name: 'Organization Members' })).toHaveAttribute('href', '/org/org-1/members');
      expect(screen.getByRole('link', { name: 'Organization Settings' })).toHaveAttribute('href', '/org/org-1/settings');
    });

    it('renders correct badge and nav links for moderator, performer, and producer+performer', () => {
      // Moderator
      mockAuth.isAuthenticated = true;
      mockAuth.user = { id: 'm1', email: 'mod@test.com' };
      mockRole.role = 'moderator';
      mockRole.isModerator = true;
      mockRole.isProducer = false;
      const { rerender } = render(<TestWrapper><NavBar /></TestWrapper>);
      expect(screen.getByText('Moderator')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'User Management' })).not.toBeInTheDocument();

      // Performer-only
      mockRole.role = 'performer';
      mockRole.isModerator = false;
      mockRole.isPerformer = true;
      rerender(<TestWrapper><NavBar /></TestWrapper>);
      expect(screen.getByText('Performer')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Shows' })).toHaveAttribute('href', '/shows/performing');
      expect(screen.queryByRole('link', { name: 'User Management' })).not.toBeInTheDocument();

      // Producer + Performer
      mockRole.role = 'producer';
      mockRole.isProducer = true;
      mockRole.isPerformer = true;
      rerender(<TestWrapper><NavBar /></TestWrapper>);
      expect(screen.getByText('Producer')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Shows' })).toBeInTheDocument();
    });
  });
});