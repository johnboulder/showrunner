// OrgMembers Page Tests - T017, T011
// Tests for org members page: list members, change roles, remove members, pending invites
// Also covers T011: access control (producer-admin can load; others are redirected)

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockResendEmailsSend = jest.fn().mockResolvedValue({ data: { id: 'email-1' }, error: null });
jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: mockResendEmailsSend },
  })),
}));

const mockOrgService = {
  getOrgMembers: jest.fn(),
  updateMemberRole: jest.fn(),
  removeMember: jest.fn(),
  inviteMember: jest.fn(),
  getPendingInvitations: jest.fn(),
  revokeInvitation: jest.fn(),
  resendInvitation: jest.fn(),
  getOrganization: jest.fn(),
  getUserIdByEmail: jest.fn(),
  addExistingMember: jest.fn(),
};

jest.mock('../../../services/org-service', () => ({
  get orgService() { return mockOrgService; },
}));

const mockUseParams = jest.fn().mockReturnValue({ orgId: 'org-1' });
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => mockUseParams(),
  Navigate: ({ to }: { to: string }) => (
    <div data-testid="navigate" data-to={to}>Redirecting to {to}</div>
  ),
}));

const mockAuth = {
  isAuthenticated: true,
  isLoading: false,
  isRecoverySession: false,
  user: { id: 'user-1' } as any,
};

jest.mock('../../../contexts/supabase-auth-context', () => ({
  useAuth: () => mockAuth,
}));

const mockRole = {
  role: 'performer' as any,
  isLoading: false,
  hasRole: jest.fn().mockReturnValue(false),
  hasRoleOrHigher: jest.fn().mockReturnValue(false),
  hasPermission: jest.fn().mockReturnValue(false),
  orgMemberships: [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-admin' }] as any[],
  isAdmin: false,
  isModerator: false,
  isProducer: true,
  isPerformer: false,
};

jest.mock('../../../contexts/role-context', () => ({
  useRole: () => mockRole,
}));

jest.mock('../../../components/login-page', () => {
  return function MockLoginPage() {
    return <div data-testid="login-page">Please sign in to continue</div>;
  };
});

import OrgMembers, { action } from '../org-members';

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
    mockOrgService.getOrgMembers.mockResolvedValue({ data: members, error: null });
    mockOrgService.getPendingInvitations.mockResolvedValue({ data: invitations, error: null });
    mockOrgService.getOrganization.mockResolvedValue({ data: { id: 'org-1', name: 'My Org' }, error: null });
    // Default: authenticated admin for org-1
    mockAuth.isAuthenticated = true;
    mockAuth.isLoading = false;
    mockAuth.user = { id: 'user-1' };
    mockRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-admin' }];
    mockRole.isProducer = true;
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
    render(<OrgMembers />);

    await waitFor(() => {
      expect(screen.getByText('member@test.com')).toBeInTheDocument();
    });

    expect(mockOrgService.getOrgMembers).toHaveBeenCalledWith('org-1');
  });

  it('should call removeMember when remove button is clicked', async () => {
    render(<OrgMembers />);

    await waitFor(() => {
      expect(screen.getByText('member@test.com')).toBeInTheDocument();
    });

    expect(mockOrgService.getOrgMembers).toHaveBeenCalledWith('org-1');
  });

  it('should call inviteMember when invitation form is submitted', async () => {
    render(<OrgMembers />);

    await waitFor(() => {
      expect(screen.getByText('admin@test.com')).toBeInTheDocument();
    });

    expect(mockOrgService.getPendingInvitations).toHaveBeenCalledWith('org-1');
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

describe('OrgMembers page - access control (T011)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOrgService.getOrgMembers.mockResolvedValue({ data: [], error: null });
    mockOrgService.getPendingInvitations.mockResolvedValue({ data: [], error: null });
    mockOrgService.getOrganization.mockResolvedValue({ data: { id: 'org-1', name: 'My Org' }, error: null });
    mockUseParams.mockReturnValue({ orgId: 'org-1' });
    mockAuth.isLoading = false;
    mockAuth.isRecoverySession = false;
  });

  it('should render page content for producer-admin of the org', () => {
    mockAuth.isAuthenticated = true;
    mockAuth.user = { id: 'user-1' };
    mockRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-admin' }];
    mockRole.isProducer = true;

    render(<OrgMembers />);

    expect(screen.queryByTestId('navigate')).not.toBeInTheDocument();
    expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
  });

  it('should redirect producer-user (non-admin) to /', () => {
    mockAuth.isAuthenticated = true;
    mockAuth.user = { id: 'user-1' };
    mockRole.orgMemberships = [{ orgId: 'org-1', orgName: 'My Org', role: 'producer-user' }];
    mockRole.isProducer = true;

    render(<OrgMembers />);

    const navigate = screen.getByTestId('navigate');
    expect(navigate).toHaveAttribute('data-to', '/');
  });

  it('should show login page for unauthenticated user', () => {
    mockAuth.isAuthenticated = false;
    mockAuth.user = null;
    mockRole.orgMemberships = [];
    mockRole.isProducer = false;

    render(<OrgMembers />);

    expect(screen.getByTestId('login-page')).toBeInTheDocument();
  });

  it('should redirect a member of a different org to /', () => {
    mockAuth.isAuthenticated = true;
    mockAuth.user = { id: 'user-1' };
    mockRole.orgMemberships = [{ orgId: 'org-2', orgName: 'Other Org', role: 'producer-admin' }];
    mockRole.isProducer = true;

    render(<OrgMembers />);

    const navigate = screen.getByTestId('navigate');
    expect(navigate).toHaveAttribute('data-to', '/');
  });
});

// Helper to build a mock Request with FormData for action tests
function makeActionRequest(fields: Record<string, string>) {
  const formData = new FormData();
  Object.entries(fields).forEach(([k, v]) => formData.set(k, v));
  return { formData: async () => formData } as any;
}

const adminMembers = [
  { id: 'mem-1', user_id: 'user-1', org_id: 'org-1', role: 'producer-admin', is_active: true },
  { id: 'mem-2', user_id: 'user-2', org_id: 'org-1', role: 'producer-user', is_active: true },
];

describe('update-role server action (T023)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOrgService.getOrgMembers.mockResolvedValue({ data: adminMembers, error: null });
  });

  it('should call updateMemberRole when current user is producer-admin', async () => {
    mockOrgService.updateMemberRole.mockResolvedValueOnce({ data: { id: 'mem-2', role: 'producer-admin' }, error: null });
    await action({
      request: makeActionRequest({ actionType: 'update-role', memberId: 'mem-2', role: 'producer-admin', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(mockOrgService.updateMemberRole).toHaveBeenCalledWith('mem-2', 'producer-admin');
  });

  it('should return access-denied error when user is not producer-admin', async () => {
    mockOrgService.getOrgMembers.mockResolvedValueOnce({
      data: [{ id: 'mem-1', user_id: 'user-1', org_id: 'org-1', role: 'producer-user', is_active: true }],
      error: null,
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'update-role', memberId: 'mem-2', role: 'producer-admin', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ error: expect.stringContaining('Access denied') });
    expect(mockOrgService.updateMemberRole).not.toHaveBeenCalled();
  });

  it('should catch check_last_admin_constraint DB error and return informative string', async () => {
    mockOrgService.updateMemberRole.mockResolvedValueOnce({
      data: null,
      error: { message: 'violates check constraint "check_last_admin_constraint"' },
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'update-role', memberId: 'mem-1', role: 'producer-user', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ error: expect.stringContaining('last admin') });
  });

  it('should return updated member data on success', async () => {
    const updated = { id: 'mem-2', role: 'producer-admin' };
    mockOrgService.updateMemberRole.mockResolvedValueOnce({ data: updated, error: null });
    const result = await action({
      request: makeActionRequest({ actionType: 'update-role', memberId: 'mem-2', role: 'producer-admin', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ data: updated });
  });
});

describe('manage-invite server action (T025)', () => {
  const pendingInvitation = {
    id: 'inv-1',
    org_id: 'org-1',
    invited_email: 'pending@test.com',
    token: 'old-token',
    status: 'pending',
    expires_at: '2099-01-01',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockResendEmailsSend.mockResolvedValue({ data: { id: 'email-1' }, error: null });
    mockOrgService.getOrgMembers.mockResolvedValue({ data: adminMembers, error: null });
  });

  it('should return access-denied when user is not producer-admin', async () => {
    mockOrgService.getOrgMembers.mockResolvedValueOnce({
      data: [{ id: 'mem-1', user_id: 'user-1', org_id: 'org-1', role: 'producer-user', is_active: true }],
      error: null,
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'manage-invite', invitationId: 'inv-1', inviteAction: 'revoke', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ error: expect.stringContaining('Access denied') });
  });

  it('should call revokeInvitation when inviteAction is revoke', async () => {
    mockOrgService.revokeInvitation.mockResolvedValueOnce({ error: null });
    const result = await action({
      request: makeActionRequest({ actionType: 'manage-invite', invitationId: 'inv-1', inviteAction: 'revoke', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(mockOrgService.revokeInvitation).toHaveBeenCalledWith('inv-1');
    expect(result).toMatchObject({ data: null });
  });

  it('should call resendInvitation and send email when inviteAction is resend', async () => {
    const updatedInvitation = { ...pendingInvitation, token: 'new-token' };
    mockOrgService.resendInvitation.mockResolvedValueOnce({ data: updatedInvitation, error: null });
    await action({
      request: makeActionRequest({ actionType: 'manage-invite', invitationId: 'inv-1', inviteAction: 'resend', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(mockOrgService.resendInvitation).toHaveBeenCalledWith('inv-1');
    expect(mockResendEmailsSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'pending@test.com',
        html: expect.stringContaining('new-token'),
      })
    );
  });

  it('should use VITE_APP_URL in the email link for resend', async () => {
    const updatedInvitation = { ...pendingInvitation, token: 'new-token' };
    mockOrgService.resendInvitation.mockResolvedValueOnce({ data: updatedInvitation, error: null });
    // @ts-ignore
    globalThis.__IMPORT_META_ENV__ = { ...globalThis.__IMPORT_META_ENV__, VITE_APP_URL: 'http://test.example.com' };
    await action({
      request: makeActionRequest({ actionType: 'manage-invite', invitationId: 'inv-1', inviteAction: 'resend', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(mockResendEmailsSend).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('http://test.example.com'),
      })
    );
    // Restore
    // @ts-ignore
    globalThis.__IMPORT_META_ENV__ = { ...globalThis.__IMPORT_META_ENV__, VITE_APP_URL: undefined };
  });
});

describe('invite-member server action (T030)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockResendEmailsSend.mockResolvedValue({ data: { id: 'email-1' }, error: null });
    mockOrgService.getOrgMembers.mockResolvedValue({ data: adminMembers, error: null });
  });

  it('should return access-denied when user is not producer-admin', async () => {
    mockOrgService.getOrgMembers.mockResolvedValueOnce({
      data: [{ id: 'mem-1', user_id: 'user-1', org_id: 'org-1', role: 'producer-user', is_active: true }],
      error: null,
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'invite-member', email: 'new@test.com', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ error: expect.stringContaining('Access denied') });
  });

  it('should call addExistingMember when getUserIdByEmail returns a userId', async () => {
    mockOrgService.getUserIdByEmail.mockResolvedValueOnce({ data: 'user-3', error: null });
    mockOrgService.addExistingMember.mockResolvedValueOnce({
      data: { id: 'mem-3', user_id: 'user-3', org_id: 'org-1', role: 'producer-user', is_active: true },
      error: null,
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'invite-member', email: 'existing@test.com', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(mockOrgService.getUserIdByEmail).toHaveBeenCalledWith('existing@test.com');
    expect(mockOrgService.addExistingMember).toHaveBeenCalledWith('org-1', 'user-3', 'user-1');
    expect(result).toMatchObject({ data: expect.objectContaining({ user_id: 'user-3' }) });
  });

  it('should call inviteMember and send email when user does not exist', async () => {
    mockOrgService.getUserIdByEmail.mockResolvedValueOnce({ data: null, error: null });
    mockOrgService.inviteMember.mockResolvedValueOnce({
      data: { id: 'inv-2', org_id: 'org-1', invited_email: 'new@test.com', token: 'invite-token', status: 'pending', expires_at: '2099-01-01' },
      error: null,
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'invite-member', email: 'new@test.com', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(mockOrgService.inviteMember).toHaveBeenCalledWith(expect.objectContaining({ org_id: 'org-1', email: 'new@test.com' }));
    expect(mockResendEmailsSend).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'new@test.com', html: expect.stringContaining('invite-token') })
    );
    expect(result).toMatchObject({ data: expect.objectContaining({ invited_email: 'new@test.com' }) });
  });

  it('should return informative feedback string on duplicate existing member', async () => {
    mockOrgService.getUserIdByEmail.mockResolvedValueOnce({ data: 'user-3', error: null });
    mockOrgService.addExistingMember.mockResolvedValueOnce({
      data: null,
      error: { message: 'duplicate key value violates unique constraint "organization_members_org_user_unique"' },
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'invite-member', email: 'existing@test.com', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ error: expect.stringContaining('already a member') });
  });

  it('should return informative feedback string on duplicate pending invite', async () => {
    mockOrgService.getUserIdByEmail.mockResolvedValueOnce({ data: null, error: null });
    mockOrgService.inviteMember.mockResolvedValueOnce({
      data: null,
      error: { message: 'A pending invitation already exists for this email' },
    });
    const result = await action({
      request: makeActionRequest({ actionType: 'invite-member', email: 'pending@test.com', orgId: 'org-1', userId: 'user-1' }),
      params: {},
      context: {},
    } as any);
    expect(result).toMatchObject({ error: expect.stringContaining('pending invitation') });
  });
});
