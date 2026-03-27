// AcceptInvite Page Tests - T018, T033
// Tests for accept-invite page: valid token acceptance, expired/revoked token handling,
// unauthenticated user flow with Auth component

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

const mockOrgService = {
  acceptInvitation: jest.fn(),
  getInvitationByToken: jest.fn(),
};

jest.mock('../../../services/org-service', () => ({
  get orgService() { return mockOrgService; },
}));

jest.mock('@supabase/auth-ui-react', () => ({
  Auth: () => <div data-testid="auth-component">Sign in to accept invitation</div>,
}));

jest.mock('../../../config/supabase', () => ({
  supabase: {},
}));

const mockNavigate = jest.fn();
const mockUseParams = jest.fn().mockReturnValue({ token: 'valid-token' });
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => mockUseParams(),
  useNavigate: () => mockNavigate,
}));

const mockAuthContext: {
  user: { id: string } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isRecoverySession: boolean;
} = {
  user: { id: 'user-123' },
  isAuthenticated: true,
  isLoading: false,
  isRecoverySession: false,
};

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuthContext,
}));

import AcceptInvite from '../accept-invite';

const validInvitation = {
  id: 'inv-1',
  org_id: 'org-1',
  invited_email: 'test@example.com',
  token: 'valid-token',
  status: 'pending' as const,
  expires_at: '2099-01-01',
  invited_by: 'user-admin',
  role: 'producer-user' as const,
  created_at: '2024-01-01',
};

describe('AcceptInvite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthContext.user = { id: 'user-123' };
    mockAuthContext.isAuthenticated = true;
    mockAuthContext.isLoading = false;
    mockAuthContext.isRecoverySession = false;
    // Default: valid invitation found
    mockOrgService.getInvitationByToken.mockResolvedValue({ data: validInvitation, error: null });
  });

  it('should accept a valid invitation and redirect', async () => {
    mockOrgService.acceptInvitation.mockResolvedValueOnce({
      data: { id: 'mem-1', org_id: 'org-1', user_id: 'user-123', role: 'producer-user' },
      error: null,
    });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(mockOrgService.acceptInvitation).toHaveBeenCalledWith('valid-token');
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalled();
    });
  });

  it('should display error for expired token', async () => {
    mockOrgService.acceptInvitation.mockResolvedValueOnce({
      data: null,
      error: { message: 'Invitation has expired' },
    });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(screen.getByText(/expired/i)).toBeInTheDocument();
    });
  });

  it('should display error for revoked token', async () => {
    mockOrgService.acceptInvitation.mockResolvedValueOnce({
      data: null,
      error: { message: 'Invitation has been revoked' },
    });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(screen.getByText(/revoked/i)).toBeInTheDocument();
    });
  });

  it('should show loading state while processing', () => {
    mockOrgService.getInvitationByToken.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<AcceptInvite />);

    expect(screen.getByText(/processing|accepting|loading/i)).toBeInTheDocument();
  });

  it('should show Auth component (not redirect) when not authenticated but token is valid', async () => {
    mockAuthContext.user = null;
    mockAuthContext.isAuthenticated = false;

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(screen.getByTestId('auth-component')).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('AcceptInvite - unauthenticated extension (T033)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseParams.mockReturnValue({ token: 'valid-token' });
    mockAuthContext.isLoading = false;
    mockAuthContext.isRecoverySession = false;
  });

  it('should call getInvitationByToken on render for pre-validation', async () => {
    mockAuthContext.isAuthenticated = true;
    mockAuthContext.user = { id: 'user-123' };
    mockOrgService.getInvitationByToken.mockResolvedValue({ data: validInvitation, error: null });
    mockOrgService.acceptInvitation.mockResolvedValueOnce({ data: { id: 'mem-1', org_id: 'org-1' }, error: null });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(mockOrgService.getInvitationByToken).toHaveBeenCalledWith('valid-token');
    });
  });

  it('should show error page (no redirect) when token is expired or not found', async () => {
    mockAuthContext.isAuthenticated = true;
    mockAuthContext.user = { id: 'user-123' };
    mockOrgService.getInvitationByToken.mockResolvedValue({ data: null, error: null });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(screen.getByText(/invalid|expired|not found/i)).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockOrgService.acceptInvitation).not.toHaveBeenCalled();
  });

  it('should show Auth component for unauthenticated users with a valid token', async () => {
    mockAuthContext.isAuthenticated = false;
    mockAuthContext.user = null;
    mockOrgService.getInvitationByToken.mockResolvedValue({ data: validInvitation, error: null });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(screen.getByTestId('auth-component')).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalledWith('/login');
  });

  it('should call acceptInvitation and redirect for authenticated user with valid token', async () => {
    mockAuthContext.isAuthenticated = true;
    mockAuthContext.user = { id: 'user-123' };
    mockOrgService.getInvitationByToken.mockResolvedValue({ data: validInvitation, error: null });
    mockOrgService.acceptInvitation.mockResolvedValueOnce({ data: { id: 'mem-1', org_id: 'org-1' }, error: null });

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(mockOrgService.acceptInvitation).toHaveBeenCalledWith('valid-token');
      expect(mockNavigate).toHaveBeenCalled();
    });
  });
});
