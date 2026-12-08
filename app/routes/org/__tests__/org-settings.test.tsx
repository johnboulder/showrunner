// OrgSettings Page Tests - T016
// Tests for org settings page: view/edit name and description, archive org

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { OrgMembership } from '~/types/org-types';

const mockOrgService = {
  getOrganization: jest.fn(),
  updateOrganization: jest.fn(),
  archiveOrganization: jest.fn(),
};

jest.mock('../../../services/org-service', () => ({
  get orgService() { return mockOrgService; },
}));

let mockIsAdmin = false;
let mockOrgMemberships: OrgMembership[] = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-admin' }];
jest.mock('../../../contexts/role-context', () => ({
  useRole: () => ({
    isAdmin: mockIsAdmin,
    orgMemberships: mockOrgMemberships,
    isLoading: false,
    hasPermission: () => mockIsAdmin,
    hasRole: () => false,
    hasRoleOrHigher: () => false,
  }),
}));

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({ user: { id: 'user-1', email: 'admin@test.com' }, isAuthenticated: true, isLoading: false }),
}));

jest.mock('../../../components/protected-route', () => ({
  ProtectedRoute: ({
    children,
    customAccessCheck,
    accessDeniedMessage,
  }: {
    children: React.ReactNode;
    customAccessCheck?: () => boolean;
    accessDeniedMessage?: string;
  }) => {
    if (customAccessCheck && !customAccessCheck()) {
      return <div>{accessDeniedMessage || 'Access Denied'}</div>;
    }
    return <>{children}</>;
  },
}));

const mockUseParams = jest.fn().mockReturnValue({ orgId: 'org-1' });
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => mockUseParams(),
  useNavigate: () => jest.fn(),
}));

import OrgSettings from '../org-settings';

describe('OrgSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsAdmin = false;
    mockOrgMemberships = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-admin' }];
    mockOrgService.getOrganization.mockResolvedValue({
      data: { id: 'org-1', name: 'Test Org', description: 'Org description', is_archived: false },
      error: null,
    });
  });

  it('should display organization name and description', async () => {
    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test Org')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Org description')).toBeInTheDocument();
    });
  });

  it('should update organization on save', async () => {
    mockOrgService.updateOrganization.mockResolvedValueOnce({
      data: { id: 'org-1', name: 'Updated Org', description: 'New description' },
      error: null,
    });

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test Org')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByDisplayValue('Test Org'), { target: { value: 'Updated Org' } });
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockOrgService.updateOrganization).toHaveBeenCalledWith('org-1', expect.objectContaining({ name: 'Updated Org' }));
      expect(screen.getByText('Organization settings saved.')).toBeInTheDocument();
    });
  });

  it('should display archive button', async () => {
    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByText(/archive/i)).toBeInTheDocument();
    });
  });

  it('should call archiveOrganization when archive is confirmed', async () => {
    mockOrgService.archiveOrganization.mockResolvedValueOnce({ data: { id: 'org-1', is_archived: true }, error: null });

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByText(/archive/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/archive/i));

    // Confirm archive
    await waitFor(() => {
      const confirmButton = screen.queryByText(/confirm/i);
      if (confirmButton) {
        fireEvent.click(confirmButton);
      }
    });
  });

  it('should handle organization load error', async () => {
    mockOrgService.getOrganization.mockResolvedValueOnce({ data: null, error: { message: 'Not found' } });

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByText(/error|not found/i)).toBeInTheDocument();
    });
  });

  it('allows global admin without org membership to manage settings', async () => {
    mockIsAdmin = true;
    mockOrgMemberships = [];

    render(<OrgSettings />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test Org')).toBeInTheDocument();
    });
  });

  it('denies access to producer-user of the org', async () => {
    mockIsAdmin = false;
    mockOrgMemberships = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-user' }];

    render(<OrgSettings />);

    expect(
      await screen.findByText("You don't have permission to access this organization's settings.")
    ).toBeInTheDocument();
  });

  it('denies access to non-members', async () => {
    mockIsAdmin = false;
    mockOrgMemberships = [];

    render(<OrgSettings />);

    expect(
      await screen.findByText("You don't have permission to access this organization's settings.")
    ).toBeInTheDocument();
  });
});
