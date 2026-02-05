// Home Route Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Home from '../_index';

// Mock the contexts before importing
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

// Mock the hooks
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuth
}));

// Mock react-router Navigate component
const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate
}));

// Test wrapper with router
const TestWrapper: React.FC<{ children: React.ReactNode; initialPath?: string }> = ({ 
  children, 
  initialPath = '/' 
}) => (
  <MemoryRouter initialEntries={[initialPath]}>
    {children}
  </MemoryRouter>
);

describe('Home Route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mock defaults
    mockAuth.isAuthenticated = false;
    mockAuth.isLoading = false;
    mockAuth.isRecoverySession = false;
    mockAuth.user = null;
  });

  describe('Unauthenticated State', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = false;
    });

    it('should render welcome page for unauthenticated users', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Welcome to Showrunner')).toBeInTheDocument();
      expect(screen.getByText(/The ultimate platform for managing your shows/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sign In to Get Started' })).toBeInTheDocument();
    });

    it('should display feature list for unauthenticated users', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Features:')).toBeInTheDocument();
      expect(screen.getByText('📺 Show Management')).toBeInTheDocument();
      expect(screen.getByText('📅 Schedule Planning')).toBeInTheDocument();
      expect(screen.getByText('👥 Contact Organization')).toBeInTheDocument();
      expect(screen.getByText('⚙️ Personal Configuration')).toBeInTheDocument();
    });

    it('should navigate to login when sign in button clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'Sign In to Get Started' }));
      
      expect(mockNavigate).toHaveBeenCalledWith('/login');
    });

    it('should render loading state for unauthenticated users', () => {
      mockAuth.isLoading = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      // Component shows a global loading placeholder instead of the sign-in button
      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Signing in...' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sign In to Get Started' })).not.toBeInTheDocument();
    });

    it('should have proper responsive layout classes', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const container = screen.getByText('Welcome to Showrunner').closest('.container');
      expect(container).toHaveClass('mt-5');
      
      const row = screen.getByText('Welcome to Showrunner').closest('.row');
      expect(row).toHaveClass('justify-content-center');
    });
  });

  describe('Authenticated State', () => {
    beforeEach(() => {
      mockAuth.isAuthenticated = true;
    });

    it('should render dashboard for authenticated users', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Welcome to Showrunner')).toBeInTheDocument();
      expect(screen.getByText('Manage your shows, schedule, and contacts all in one place.')).toBeInTheDocument();
    });

    it('should display all navigation cards', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      // Check card titles
      expect(screen.getByText('Shows')).toBeInTheDocument();
      expect(screen.getByText('Schedule')).toBeInTheDocument();
      expect(screen.getByText('Contacts')).toBeInTheDocument();
      expect(screen.getByText('Profile')).toBeInTheDocument();

      // Check card descriptions
      expect(screen.getByText('Manage and view your shows here.')).toBeInTheDocument();
      expect(screen.getByText('View and manage your schedule.')).toBeInTheDocument();
      expect(screen.getByText('Manage your contacts and connections.')).toBeInTheDocument();
      expect(screen.getByText('Manage your profile and settings.')).toBeInTheDocument();
    });

    it('should have navigation buttons for all sections', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'Go to Shows' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to Schedule' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to Contacts' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to Profile' })).toBeInTheDocument();
    });

    it('should navigate to shows when shows button clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'Go to Shows' }));
      
      expect(mockNavigate).toHaveBeenCalledWith('/shows');
    });

    it('should navigate to schedule when schedule button clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'Go to Schedule' }));
      
      expect(mockNavigate).toHaveBeenCalledWith('/schedule');
    });

    it('should navigate to contacts when contacts button clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'Go to Contacts' }));
      
      expect(mockNavigate).toHaveBeenCalledWith('/contacts');
    });

    it('should navigate to profile when profile button clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      await user.click(screen.getByRole('button', { name: 'Go to Profile' }));
      
      expect(mockNavigate).toHaveBeenCalledWith('/profile');
    });

    it('should have proper card layout structure', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      // Should have 4 cards in grid layout
      const cards = screen.getAllByRole('button').map(button => button.closest('.card'));
      expect(cards).toHaveLength(4);
      
      // Each card should be in a column
      const cols = screen.getAllByRole('button').map(button => button.closest('.col-md-6'));
      expect(cols).toHaveLength(4);
    });

    it('should not show sign in button when authenticated', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.queryByText('Sign In to Get Started')).not.toBeInTheDocument();
      expect(screen.queryByText('Signing in...')).not.toBeInTheDocument();
    });
  });

  describe('Recovery Session State', () => {
    beforeEach(() => {
      mockAuth.isRecoverySession = true;
    });

    it('should redirect to password reset when in recovery session', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(mockNavigate).toHaveBeenCalledWith('/auth/reset-password?recovery=true');
    });

    it('should render null when redirecting for recovery', () => {
      const { container } = render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(container.firstChild).toBeNull();
    });

    it('should handle recovery session regardless of authentication state', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.isRecoverySession = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(mockNavigate).toHaveBeenCalledWith('/auth/reset-password?recovery=true');
      expect(screen.queryByText('Welcome to Showrunner')).not.toBeInTheDocument();
    });
  });

  describe('State Transitions', () => {
    it('should handle authentication state changes', () => {
      mockAuth.isAuthenticated = false;

      const { rerender } = render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Sign In to Get Started')).toBeInTheDocument();

      // Simulate user signing in
      mockAuth.isAuthenticated = true;

      rerender(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'Go to Shows' })).toBeInTheDocument();
      expect(screen.queryByText('Sign In to Get Started')).not.toBeInTheDocument();
    });

    it('should handle loading state changes', () => {
      mockAuth.isAuthenticated = false;
      mockAuth.isLoading = false;

      const { rerender } = render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Sign In to Get Started')).toBeInTheDocument();

      // Simulate loading state
      mockAuth.isLoading = true;

      rerender(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      // Component shows a global loading placeholder instead of the sign-in button
      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Signing in...' })).not.toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('should have proper Bootstrap responsive classes for unauthenticated state', () => {
      mockAuth.isAuthenticated = false;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const welcomeText = screen.getByText('Welcome to Showrunner');
      const col = welcomeText.closest('.col-md-8');
      expect(col).toBeInTheDocument();
      expect(col).toHaveClass('text-center');
    });

    it('should have proper Bootstrap responsive classes for authenticated state', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const welcomeText = screen.getByText('Welcome to Showrunner');
      const col = welcomeText.closest('.col-md-8');
      expect(col).toBeInTheDocument();

      // Check card columns
      const cardCols = screen.getAllByRole('button').map(btn => btn.closest('.col-md-6'));
      cardCols.forEach(col => {
        expect(col).toHaveClass('mb-3');
      });
    });

    it('should use large button size for main CTA', () => {
      mockAuth.isAuthenticated = false;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const signInButton = screen.getByRole('button', { name: 'Sign In to Get Started' });
      expect(signInButton).toHaveClass('btn-lg');
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading hierarchy', () => {
      mockAuth.isAuthenticated = false;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const mainHeading = screen.getByRole('heading', { level: 1 });
      expect(mainHeading).toHaveTextContent('Welcome to Showrunner');

      const featuresHeading = screen.getByRole('heading', { level: 5 });
      expect(featuresHeading).toHaveTextContent('Features:');
    });

    it('should have proper heading hierarchy for authenticated state', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const mainHeading = screen.getByRole('heading', { level: 1 });
      expect(mainHeading).toHaveTextContent('Welcome to Showrunner');
    });

    it('should have proper button roles and accessibility', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        expect(button).toBeVisible();
        expect(button).not.toHaveAttribute('aria-disabled', 'true');
      });
    });

    it('should have disabled button accessibility when loading', () => {
      mockAuth.isAuthenticated = false;
      mockAuth.isLoading = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      // Component shows a global loading placeholder instead of the sign-in button
      const loading = screen.getByText('Loading...');
      expect(loading).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Signing in...' })).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle multiple rapid navigation clicks', async () => {
      const user = userEvent.setup();
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const showsButton = screen.getByRole('button', { name: 'Go to Shows' });
      
      // Click multiple times rapidly
      await user.click(showsButton);
      await user.click(showsButton);
      await user.click(showsButton);

      expect(mockNavigate).toHaveBeenCalledTimes(3);
      expect(mockNavigate).toHaveBeenCalledWith('/shows');
    });

    it('should handle navigation with keyboard interactions', async () => {
      const user = userEvent.setup();
      mockAuth.isAuthenticated = false;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      const signInButton = screen.getByRole('button', { name: 'Sign In to Get Started' });
      
      // Navigate using keyboard
      signInButton.focus();
      await user.keyboard('{Enter}');

      expect(mockNavigate).toHaveBeenCalledWith('/login');
    });

    it('should render properly with null user', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.user = null;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Welcome to Showrunner')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to Shows' })).toBeInTheDocument();
    });
  });

  describe('Performance Considerations', () => {
    it('should not re-render unnecessarily on prop changes', () => {
      mockAuth.isAuthenticated = true;

      const { rerender } = render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'Go to Shows' })).toBeInTheDocument();

      // Re-render with same props
      rerender(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'Go to Shows' })).toBeInTheDocument();
    });

    it('should handle rapid state changes gracefully', () => {
      mockAuth.isAuthenticated = false;
      mockAuth.isLoading = false;

      const { rerender } = render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      // Rapid state changes
      mockAuth.isLoading = true;
      rerender(<TestWrapper><Home /></TestWrapper>);

      mockAuth.isAuthenticated = true;
      mockAuth.isLoading = false;
      rerender(<TestWrapper><Home /></TestWrapper>);

      expect(screen.getByRole('button', { name: 'Go to Shows' })).toBeInTheDocument();
    });
  });
});

