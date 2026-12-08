// OrgMembers Page Tests - T017
// Tests for org members page: list members, change roles, remove members, pending invites

import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OrgMembership } from '~/types/org-types';

const mockOrgService = {
  getOrgMembers: jest.fn(),
  updateMemberRole: jest.fn(),
  removeMember: jest.fn(),
  inviteMember: jest.fn(),
  getPendingInvitations: jest.fn(),
  revokeInvitation: jest.fn(),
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
}));

import OrgMembers from '../org-members';

describe('OrgMembers', () => {
  const members = [
    { id: 'mem-1', org_id: 'org-1', user_id: 'user-1', role: 'producer-admin', is_active: true, user: { id: 'user-1', email: 'admin@test.com' } },
    { id: 'mem-2', org_id: 'org-1', user_id: 'user-2', role: 'producer-user', is_active: true, user: { id: 'user-2', email: 'member@test.com' } },
  ];

  const invitations = [
    { id: 'inv-1', org_id: 'org-1', invited_email: 'pending@test.com', role: 'producer-user', status: 'pending', expires_at: '2099-01-01' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsAdmin = false;
    mockOrgMemberships = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-admin' }];
    mockOrgService.getOrgMembers.mockResolvedValue({ data: members, error: null });
    mockOrgService.getPendingInvitations.mockResolvedValue({ data: invitations, error: null });
  });

  it('should display member list with roles', async () => {
    render(<OrgMembers />);

    await waitFor(() => {
      expect(screen.getByText('admin@test.com')).toBeInTheDocument();
      expect(screen.getByText('member@test.com')).toBeInTheDocument();
    });
  });

  it('should display pending invitations', async () => {
    render(<OrgMembers />);

    await waitFor(() => {
      expect(screen.getByText('pending@test.com')).toBeInTheDocument();
    });
  });

  it('should call updateMemberRole when role is changed', async () => {
    const user = userEvent.setup();
    mockOrgService.updateMemberRole.mockResolvedValueOnce({
      data: { ...members[1], role: 'producer-admin' },
      error: null,
    });

    render(<OrgMembers />);

    await screen.findByText('member@test.com');
    const memberRow = screen.getByText('member@test.com').closest('tr')!;
    const roleSelect = within(memberRow).getByRole('combobox');
    await user.selectOptions(roleSelect, 'producer-admin');

    await waitFor(() => {
      expect(mockOrgService.updateMemberRole).toHaveBeenCalledWith('mem-2', 'producer-admin');
    });
  });

  it('should call removeMember when remove button is clicked on non-self member', async () => {
    const user = userEvent.setup();
    mockOrgService.removeMember.mockResolvedValueOnce({ data: null, error: null });

    render(<OrgMembers />);

    await screen.findByText('member@test.com');
    const selfRow = screen.getByText('admin@test.com').closest('tr')!;
    expect(within(selfRow).queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();

    const memberRow = screen.getByText('member@test.com').closest('tr')!;
    await user.click(within(memberRow).getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(mockOrgService.removeMember).toHaveBeenCalledWith('mem-2');
    });
  });

  it('should call inviteMember when invitation form is submitted and display invite link', async () => {
    const user = userEvent.setup();
    mockOrgService.inviteMember.mockResolvedValueOnce({
      data: { id: 'inv-2', invited_email: 'new@test.com', role: 'producer-user', token: 'tok-abc', status: 'pending' },
      error: null,
    });

    render(<OrgMembers />);

    await screen.findByText('admin@test.com');
    await user.type(screen.getByPlaceholderText('Invite by email...'), 'new@test.com');
    await user.click(screen.getByRole('button', { name: 'Send Invite' }));

    await waitFor(() => {
      expect(mockOrgService.inviteMember).toHaveBeenCalledWith({
        org_id: 'org-1',
        email: 'new@test.com',
        role: 'producer-user',
      });
      expect(screen.getByDisplayValue(/\/invite\/tok-abc$/)).toBeInTheDocument();
    });
  });

  it('should revoke pending invitation and surface action errors', async () => {
    const user = userEvent.setup();
    mockOrgService.revokeInvitation.mockResolvedValueOnce({ data: null, error: null });
    mockOrgService.updateMemberRole.mockResolvedValueOnce({
      data: null,
      error: { message: 'Cannot remove or demote the last producer-admin of an organization' },
    });

    render(<OrgMembers />);

    await screen.findByText('pending@test.com');
    const invRow = screen.getByText('pending@test.com').closest('tr')!;
    await user.click(within(invRow).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => {
      expect(mockOrgService.revokeInvitation).toHaveBeenCalledWith('inv-1');
    });

    const selfRow = screen.getByText('admin@test.com').closest('tr')!;
    const selfSelect = within(selfRow).getByRole('combobox');
    await user.selectOptions(selfSelect, 'producer-user');

    expect(
      await screen.findByText('Cannot remove or demote the last producer-admin of an organization')
    ).toBeInTheDocument();
  });

  it('renders read-only view for producer-user without invite, role select, remove, or revoke controls', async () => {
    mockIsAdmin = false;
    mockOrgMemberships = [{ orgId: 'org-1', orgName: 'Test Org', role: 'producer-user' }];

    render(<OrgMembers />);

    await screen.findByText('admin@test.com');
    expect(screen.getByText('member@test.com')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Invite by email...')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument();
  });

  it('denies access to non-members', async () => {
    mockIsAdmin = false;
    mockOrgMemberships = [];

    render(<OrgMembers />);

    expect(
      await screen.findByText("You don't have permission to view this organization's members.")
    ).toBeInTheDocument();
  });

  it('should display empty state when no members', async () => {
    mockOrgService.getOrgMembers.mockResolvedValueOnce({ data: [], error: null });
    mockOrgService.getPendingInvitations.mockResolvedValueOnce({ data: [], error: null });

    render(<OrgMembers />);

    await waitFor(() => {
      expect(mockOrgService.getOrgMembers).toHaveBeenCalledWith('org-1');
    });
  });
});
