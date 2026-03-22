// AcceptInvite Page Tests - T018
// Tests for accept-invite page: valid token acceptance, expired/revoked token handling

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

const mockOrgService = {
  acceptInvitation: jest.fn(),
};

jest.mock('../../../services/org-service', () => ({
  get orgService() { return mockOrgService; },
}));

const mockNavigate = jest.fn();
const mockUseParams = jest.fn().mockReturnValue({ token: 'valid-token' });
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => mockUseParams(),
  useNavigate: () => mockNavigate,
}));

const mockAuthContext = {
  user: { id: 'user-123' },
  isAuthenticated: true,
  isLoading: false,
};

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuthContext,
}));

import AcceptInvite from '../accept-invite';

describe('AcceptInvite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthContext.user = { id: 'user-123' };
    mockAuthContext.isAuthenticated = true;
    mockAuthContext.isLoading = false;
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
    mockOrgService.acceptInvitation.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<AcceptInvite />);

    expect(screen.getByText(/processing|accepting|loading/i)).toBeInTheDocument();
  });

  it('should redirect to login when not authenticated', async () => {
    mockAuthContext.user = null;
    mockAuthContext.isAuthenticated = false;

    render(<AcceptInvite />);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalled();
    });
  });
});
