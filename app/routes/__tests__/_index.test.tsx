// Home Route Tests - Following TDD Constitutional Requirement
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import Home from '../_index';

const mockAuth = {
  isAuthenticated: false,
  isLoading: false,
  isRecoverySession: false,
  user: null as any,
  signIn: jest.fn(),
  signOut: jest.fn(),
  resetPassword: jest.fn(),
  updatePassword: jest.fn(),
  getToken: jest.fn(),
  getUserId: jest.fn(),
  completePasswordRecovery: jest.fn(),
};

jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuth,
}));

const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

const TestWrapper: React.FC<{ children: React.ReactNode; initialPath?: string }> = ({
  children,
  initialPath = '/',
}) => (
  <MemoryRouter initialEntries={[initialPath]}>
    <Routes>
      <Route path="/" element={children} />
      <Route path="/shows" element={<div data-testid="shows-redirect-target">Shows Page</div>} />
    </Routes>
  </MemoryRouter>
);

describe('Home Route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.isAuthenticated = false;
    mockAuth.isLoading = false;
    mockAuth.isRecoverySession = false;
    mockAuth.user = null;
  });

  describe('Unauthenticated State', () => {
    it('should render welcome page and sign in CTA for unauthenticated users', () => {
      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Welcome to Showrunner')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sign In to Get Started' })).toBeInTheDocument();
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

    it('should render loading state while auth initializes', () => {
      mockAuth.isLoading = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sign In to Get Started' })).not.toBeInTheDocument();
    });
  });

  describe('Authenticated State', () => {
    it('redirects authenticated users straight to /shows', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByTestId('shows-redirect-target')).toBeInTheDocument();
      expect(screen.queryByText('Sign In to Get Started')).not.toBeInTheDocument();
    });
  });

  describe('Recovery Session State', () => {
    it('redirects to password reset when in recovery session regardless of auth state', () => {
      mockAuth.isAuthenticated = true;
      mockAuth.isRecoverySession = true;

      const { container } = render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(mockNavigate).toHaveBeenCalledWith('/auth/reset-password?recovery=true');
      expect(container.firstChild).toBeNull();
    });
  });
});
