import React from 'react';
import { render, screen } from '@testing-library/react';
import Profile from '../profile';
import { useAuth } from '../../contexts/supabase-auth-context';
import { useRole } from '../../contexts/role-context';

// Mock the contexts and config
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: jest.fn()
}));
jest.mock('../../contexts/role-context', () => ({
  useRole: jest.fn()
}));

// Inline supabase config mock to avoid referencing variables before initialization
jest.mock('../../config/supabase', () => ({
  supabase: { auth: {}, from: jest.fn() },
  authHelpers: {}
}));
jest.mock('../../components/protected-route', () => {
  return {
    ProtectedRoute: ({ children }: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
  };
});

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockUseRole = useRole as jest.MockedFunction<typeof useRole>;

describe('Profile Route', () => {
  beforeEach(() => {
    // Default mock implementations
    mockUseAuth.mockReset();
    mockUseRole.mockReset();

    mockUseAuth.mockReturnValue({
      user: {
        id: 'test-user-id',
        email: 'test@example.com',
        user_metadata: {}
      },
      session: null,
      isAuthenticated: true,
      isLoading: false,
      isRecoverySession: false,
      signIn: jest.fn(),
      signOut: jest.fn(),
      signUp: jest.fn(),
      resetPassword: jest.fn(),
      updatePassword: jest.fn(),
      completePasswordRecovery: jest.fn(),
      getToken: jest.fn(),
      getUserId: jest.fn()
    } as any);

    mockUseRole.mockReturnValue({
      role: 'producer',
      isLoading: false,
      hasPermission: jest.fn(),
      hasRole: jest.fn(),
      hasRoleOrHigher: jest.fn(),
      canAccessShow: jest.fn(),
      canManageUser: jest.fn(),
      assignRole: jest.fn(),
      refreshRole: jest.fn(),
      isAdmin: false,
      isModerator: false,
      isProducer: true,
      isPerformer: false
    } as any);
  });

  describe('Page Structure', () => {
    it('should render the profile page with correct structure', () => {
      render(<Profile />);

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
      expect(screen.getByText('User Profile')).toBeInTheDocument();
      expect(screen.getByText('Account Information')).toBeInTheDocument();
      expect(screen.getByText('Role & Permissions')).toBeInTheDocument();
    });

    it('should display correct page title and description', () => {
      render(<Profile />);

      expect(screen.getByText('Showrunner Profile System')).toBeInTheDocument();
      expect(screen.getByText(/This profile page displays your account information/)).toBeInTheDocument();
    });
  });

  describe('Account Information Display', () => {
    it('should display user email when available', () => {
      render(<Profile />);

      expect(screen.getByText('Email:')).toBeInTheDocument();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
    });

    it('should display user ID', () => {
      render(<Profile />);

      expect(screen.getByText('User ID:')).toBeInTheDocument();
      expect(screen.getByText('test-user-id')).toBeInTheDocument();
    });

    it('should display authentication provider', () => {
      render(<Profile />);

      expect(screen.getByText('Authentication:')).toBeInTheDocument();
      expect(screen.getByText('Supabase')).toBeInTheDocument();
    });

    it('should handle missing user email gracefully', () => {
      mockUseAuth.mockReturnValue({
        user: {
          id: 'test-user-id',
          email: '',
          user_metadata: {}
        },
        session: null,
        isAuthenticated: true,
        isLoading: false,
        isRecoverySession: false,
        signIn: jest.fn(),
        signOut: jest.fn(),
        signUp: jest.fn(),
        resetPassword: jest.fn(),
        updatePassword: jest.fn(),
        completePasswordRecovery: jest.fn(),
        getToken: jest.fn(),
        getUserId: jest.fn()
      } as any);

      render(<Profile />);

      // Since email is empty string, it should display the fallback
      expect(screen.getByText('Not available')).toBeInTheDocument();
    });

    it('should handle missing user gracefully', () => {
      mockUseAuth.mockReturnValue({
        user: null,
        session: null,
        isAuthenticated: false,
        isLoading: false,
        isRecoverySession: false,
        signIn: jest.fn(),
        signOut: jest.fn(),
        signUp: jest.fn(),
        resetPassword: jest.fn(),
        updatePassword: jest.fn(),
        completePasswordRecovery: jest.fn(),
        getToken: jest.fn(),
        getUserId: jest.fn()
      } as any);

      render(<Profile />);

      expect(screen.getAllByText('Not available')).toHaveLength(2); // Email and User ID
    });
  });

  describe('Role Information Display', () => {
    it('should display current role with correct badge styling for producer', () => {
      render(<Profile />);

      expect(screen.getByText('Current Role:')).toBeInTheDocument();
      expect(screen.getByText('Producer')).toBeInTheDocument();
      
      // Check if the badge has the correct Bootstrap class (success for producer)
      const roleBadge = screen.getByText('Producer');
      expect(roleBadge.closest('.badge')).toHaveClass('bg-success');
    });

    it('should display admin role with correct badge styling', () => {
      mockUseRole.mockReturnValue({
        role: 'admin',
        isLoading: false,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: true,
        isModerator: false,
        isProducer: false,
        isPerformer: false
      } as any);

      render(<Profile />);

      expect(screen.getByText('Admin')).toBeInTheDocument();
      
      const roleBadge = screen.getByText('Admin');
      expect(roleBadge.closest('.badge')).toHaveClass('bg-danger');
    });

    it('should display moderator role with correct badge styling', () => {
      mockUseRole.mockReturnValue({
        role: 'moderator',
        isLoading: false,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: false,
        isModerator: true,
        isProducer: false,
        isPerformer: false
      } as any);

      render(<Profile />);

      expect(screen.getByText('Moderator')).toBeInTheDocument();
      
      const roleBadge = screen.getByText('Moderator');
      expect(roleBadge.closest('.badge')).toHaveClass('bg-warning');
    });

    it('should display performer role with correct badge styling', () => {
      mockUseRole.mockReturnValue({
        role: 'performer',
        isLoading: false,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: false,
        isModerator: false,
        isProducer: false,
        isPerformer: true
      } as any);

      render(<Profile />);

      expect(screen.getByText('Performer')).toBeInTheDocument();
      
      const roleBadge = screen.getByText('Performer');
      expect(roleBadge.closest('.badge')).toHaveClass('bg-info');
    });
  });

  describe('Role Capabilities Display', () => {
    it('should display role capabilities for producer', () => {
      render(<Profile />);

      expect(screen.getByText('Role Capabilities:')).toBeInTheDocument();
      expect(screen.getByText('Admin Access:')).toBeInTheDocument();
      expect(screen.getByText('Moderator Access:')).toBeInTheDocument();
      expect(screen.getByText('Producer Access:')).toBeInTheDocument();
      expect(screen.getByText('Performer Access:')).toBeInTheDocument();

      // Check specific capabilities for producer role
      expect(screen.getByText('Admin Access:')).toBeInTheDocument();
      expect(screen.getByText('Moderator Access:')).toBeInTheDocument();
      expect(screen.getByText('Producer Access:')).toBeInTheDocument();
      expect(screen.getByText('Performer Access:')).toBeInTheDocument();

      // Check that the capabilities show the correct Yes/No values
      const adminAccess = screen.getByText('Admin Access:').closest('li');
      const moderatorAccess = screen.getByText('Moderator Access:').closest('li');
      const producerAccess = screen.getByText('Producer Access:').closest('li');
      const performerAccess = screen.getByText('Performer Access:').closest('li');

      expect(adminAccess).toHaveTextContent('No');
      expect(moderatorAccess).toHaveTextContent('No');
      expect(producerAccess).toHaveTextContent('Yes');
      expect(performerAccess).toHaveTextContent('No');
    });

    it('should display role capabilities for admin', () => {
      mockUseRole.mockReturnValue({
        role: 'admin',
        isLoading: false,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: true,
        isModerator: false,
        isProducer: false,
        isPerformer: false
      } as any);

      render(<Profile />);

      // Check specific capabilities for admin role
      const adminAccess = screen.getByText('Admin Access:').closest('li');
      const moderatorAccess = screen.getByText('Moderator Access:').closest('li');
      const producerAccess = screen.getByText('Producer Access:').closest('li');
      const performerAccess = screen.getByText('Performer Access:').closest('li');

      expect(adminAccess).toHaveTextContent('Yes');
      expect(moderatorAccess).toHaveTextContent('No');
      expect(producerAccess).toHaveTextContent('No');
      expect(performerAccess).toHaveTextContent('No');
    });

    it('should display role capabilities for moderator', () => {
      mockUseRole.mockReturnValue({
        role: 'moderator',
        isLoading: false,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: false,
        isModerator: true,
        isProducer: false,
        isPerformer: false
      } as any);

      render(<Profile />);

      // Check specific capabilities for moderator role
      const adminAccess = screen.getByText('Admin Access:').closest('li');
      const moderatorAccess = screen.getByText('Moderator Access:').closest('li');
      const producerAccess = screen.getByText('Producer Access:').closest('li');
      const performerAccess = screen.getByText('Performer Access:').closest('li');

      expect(adminAccess).toHaveTextContent('No');
      expect(moderatorAccess).toHaveTextContent('Yes');
      expect(producerAccess).toHaveTextContent('No');
      expect(performerAccess).toHaveTextContent('No');
    });

    it('should display role capabilities for performer', () => {
      mockUseRole.mockReturnValue({
        role: 'performer',
        isLoading: false,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: false,
        isModerator: false,
        isProducer: false,
        isPerformer: true
      } as any);

      render(<Profile />);

      // Check specific capabilities for performer role
      const adminAccess = screen.getByText('Admin Access:').closest('li');
      const moderatorAccess = screen.getByText('Moderator Access:').closest('li');
      const producerAccess = screen.getByText('Producer Access:').closest('li');
      const performerAccess = screen.getByText('Performer Access:').closest('li');

      expect(adminAccess).toHaveTextContent('No');
      expect(moderatorAccess).toHaveTextContent('No');
      expect(producerAccess).toHaveTextContent('No');
      expect(performerAccess).toHaveTextContent('Yes');
    });
  });

  describe('Protected Route Integration', () => {
    it('should render within ProtectedRoute component', () => {
      render(<Profile />);

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
    });
  });

  describe('Context Integration', () => {
    it('should use SupabaseAuthContext for user information', () => {
      render(<Profile />);

      expect(mockUseAuth).toHaveBeenCalled();
    });

    it('should use RoleContext for role information', () => {
      render(<Profile />);

      expect(mockUseRole).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle loading state gracefully', () => {
      mockUseRole.mockReturnValue({
        role: 'producer',
        isLoading: true,
        hasPermission: jest.fn(),
        hasRole: jest.fn(),
        hasRoleOrHigher: jest.fn(),
        canAccessShow: jest.fn(),
        canManageUser: jest.fn(),
        assignRole: jest.fn(),
        refreshRole: jest.fn(),
        isAdmin: false,
        isModerator: false,
        isProducer: true,
        isPerformer: false
      } as any);

      render(<Profile />);

      // Should still render the page structure even during loading
      expect(screen.getByText('User Profile')).toBeInTheDocument();
      expect(screen.getByText('Producer')).toBeInTheDocument();
    });
  });

  describe('Bootstrap Component Integration', () => {
    it('should use Bootstrap container and layout components', () => {
      render(<Profile />);

      // Check for Bootstrap classes on elements
      const container = screen.getByText('User Profile').closest('.container');
      expect(container).toBeInTheDocument();
      
      const card = screen.getByText('User Profile').closest('.card');
      expect(card).toBeInTheDocument();
    });

    it('should use Badge components for authentication and role display', () => {
      render(<Profile />);

      const supabaseBadge = screen.getByText('Supabase');
      expect(supabaseBadge).toHaveClass('badge');
      expect(supabaseBadge).toHaveClass('bg-success');

      const roleBadge = screen.getByText('Producer');
      expect(roleBadge).toHaveClass('badge');
    });
  });
});
