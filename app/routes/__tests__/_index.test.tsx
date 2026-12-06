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

let mockRole = { isProducer: true, isPerformer: false };
jest.mock('../../contexts/role-context', () => ({
  useRole: () => mockRole,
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
      <Route path="/shows/producing" element={<div data-testid="shows-producing-target">Shows Producing</div>} />
      <Route path="/shows/performing" element={<div data-testid="shows-performing-target">Shows Performing</div>} />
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
    mockRole = { isProducer: true, isPerformer: false };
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
    it('redirects authenticated producer users straight to /shows/producing', () => {
      mockAuth.isAuthenticated = true;

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByTestId('shows-producing-target')).toBeInTheDocument();
      expect(screen.queryByText('Sign In to Get Started')).not.toBeInTheDocument();
    });

    it('redirects authenticated performer-only users straight to /shows/performing', () => {
      mockAuth.isAuthenticated = true;
      mockRole = { isProducer: false, isPerformer: true };

      render(
        <TestWrapper>
          <Home />
        </TestWrapper>
      );

      expect(screen.getByTestId('shows-performing-target')).toBeInTheDocument();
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
