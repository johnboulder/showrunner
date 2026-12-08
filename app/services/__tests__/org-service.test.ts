// OrgService Unit Tests - Following TDD Constitutional Requirement
// Tests for T010 (CRUD), T011 (Membership), T012 (Invitations)

const mockSupabaseQuery = {
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  neq: jest.fn().mockReturnThis(),
  is: jest.fn().mockReturnThis(),
  order: jest.fn().mockReturnThis(),
  single: jest.fn(),
  maybeSingle: jest.fn(),
};

const mockSupabase = {
  auth: {
    getUser: jest.fn().mockResolvedValue({
      data: { user: null },
      error: null,
    }),
  },
  from: jest.fn(() => mockSupabaseQuery),
  rpc: jest.fn(),
};

import { OrgService } from '../org-service';

describe('OrgService', () => {
  let orgService: OrgService;

  beforeEach(() => {
    jest.resetAllMocks();

    mockSupabaseQuery.select.mockReturnThis();
    mockSupabaseQuery.insert.mockReturnThis();
    mockSupabaseQuery.update.mockReturnThis();
    mockSupabaseQuery.delete.mockReturnThis();
    mockSupabaseQuery.eq.mockReturnThis();
    mockSupabaseQuery.neq.mockReturnThis();
    mockSupabaseQuery.is.mockReturnThis();
    mockSupabaseQuery.order.mockReturnThis();
    mockSupabaseQuery.single.mockResolvedValue({ data: null, error: null });
    mockSupabaseQuery.maybeSingle.mockResolvedValue({ data: null, error: null });

    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockSupabase.from.mockReturnValue(mockSupabaseQuery);

    orgService = new OrgService(mockSupabase);
  });

  // --- T010: Organization CRUD ---

  describe('createOrganization', () => {
    it('should create an organization and return it', async () => {
      const org = { id: 'org-1', name: 'Test Org', description: 'A test org', is_archived: false, created_by: 'user-123', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: org, error: null });

      const result = await orgService.createOrganization({ name: 'Test Org', description: 'A test org' });

      expect(result.data).toEqual(org);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('organizations');
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.createOrganization({ name: 'Test Org' });

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });

    it('should propagate database errors', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'Unique violation' } });

      const result = await orgService.createOrganization({ name: 'Duplicate Org' });

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('getUserOrganizations', () => {
    it('should return organizations the user is a member of', async () => {
      const orgs = [
        { id: 'org-1', name: 'Org One', is_archived: false },
        { id: 'org-2', name: 'Org Two', is_archived: false },
      ];
      mockSupabaseQuery.order.mockResolvedValueOnce({ data: orgs, error: null });

      const result = await orgService.getUserOrganizations();

      expect(result.data).toEqual(orgs);
      expect(result.error).toBeNull();
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.getUserOrganizations();

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });

    it('should return empty array when no organizations found', async () => {
      mockSupabaseQuery.order.mockResolvedValueOnce({ data: [], error: null });

      const result = await orgService.getUserOrganizations();

      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
    });
  });

  describe('getOrganization', () => {
    it('should return a single organization by ID', async () => {
      const org = { id: 'org-1', name: 'Test Org', is_archived: false };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: org, error: null });

      const result = await orgService.getOrganization('org-1');

      expect(result.data).toEqual(org);
      expect(result.error).toBeNull();
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('id', 'org-1');
    });

    it('should return error for non-existent org', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'Not found' } });

      const result = await orgService.getOrganization('non-existent');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('updateOrganization', () => {
    it('should update organization name and description', async () => {
      const updatedOrg = { id: 'org-1', name: 'Updated Org', description: 'New desc' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: updatedOrg, error: null });

      const result = await orgService.updateOrganization('org-1', { name: 'Updated Org', description: 'New desc' });

      expect(result.data).toEqual(updatedOrg);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('organizations');
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('id', 'org-1');
    });

    it('should propagate permission errors', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'RLS policy violation' } });

      const result = await orgService.updateOrganization('org-1', { name: 'Update' });

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('archiveOrganization', () => {
    it('should soft-archive an organization', async () => {
      const archivedOrg = { id: 'org-1', name: 'Archived', is_archived: true, archived_at: '2026-01-01' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: archivedOrg, error: null });

      const result = await orgService.archiveOrganization('org-1');

      expect(result.data).toEqual(archivedOrg);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('organizations');
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.archiveOrganization('org-1');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  // --- T011: Organization Membership ---

  describe('getOrgMembers', () => {
    it('should return active members with emails via get_org_members_with_users RPC', async () => {
      const rpcRows = [
        {
          id: 'mem-1',
          org_id: 'org-1',
          user_id: 'user-1',
          email: 'admin@example.com',
          role: 'producer-admin',
          is_active: true,
          joined_at: '2026-01-01T00:00:00Z',
          invited_by: null,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
        {
          id: 'mem-2',
          org_id: 'org-1',
          user_id: 'user-2',
          email: 'member@example.com',
          role: 'producer-user',
          is_active: true,
          joined_at: '2026-01-02T00:00:00Z',
          invited_by: 'user-1',
          created_at: '2026-01-02T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
        },
      ];
      mockSupabase.rpc.mockResolvedValueOnce({ data: rpcRows, error: null });

      const result = await orgService.getOrgMembers('org-1');

      expect(mockSupabase.rpc).toHaveBeenCalledWith('get_org_members_with_users', {
        target_org_id: 'org-1',
      });
      expect(result.error).toBeNull();
      expect(result.data).toHaveLength(2);
      expect(result.data?.[0].user).toEqual({ id: 'user-1', email: 'admin@example.com' });
      expect(result.data?.[1].user).toEqual({ id: 'user-2', email: 'member@example.com' });
    });

    it('should return empty array when no members found', async () => {
      mockSupabase.rpc.mockResolvedValueOnce({ data: [], error: null });

      const result = await orgService.getOrgMembers('org-1');

      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
    });

    it('should return error when RPC fails', async () => {
      mockSupabase.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Permission denied' } });

      const result = await orgService.getOrgMembers('org-1');

      expect(result.data).toBeNull();
      expect(result.error).toEqual({ message: 'Permission denied' });
    });
  });

  describe('updateMemberRole', () => {
    it('should update a member role', async () => {
      const updatedMember = { id: 'mem-1', org_id: 'org-1', user_id: 'user-1', role: 'producer-admin' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: updatedMember, error: null });

      const result = await orgService.updateMemberRole('mem-1', 'producer-admin');

      expect(result.data).toEqual(updatedMember);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('organization_members');
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('id', 'mem-1');
    });

    it('should propagate last-admin guard errors', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'Cannot remove last admin' } });

      const result = await orgService.updateMemberRole('mem-1', 'producer-user');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('removeMember', () => {
    it('should deactivate a member', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: { id: 'mem-1', is_active: false }, error: null });

      const result = await orgService.removeMember('mem-1');

      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('organization_members');
    });

    it('should propagate last-admin guard errors', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'Cannot remove last admin' } });

      const result = await orgService.removeMember('mem-1');

      expect(result.error).toBeTruthy();
    });
  });

  // --- T012: Organization Invitations ---

  describe('inviteMember', () => {
    it('should create an invitation', async () => {
      const invitation = { id: 'inv-1', org_id: 'org-1', invited_email: 'new@test.com', role: 'producer-user', status: 'pending', token: 'abc123' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: invitation, error: null });

      const result = await orgService.inviteMember({ org_id: 'org-1', email: 'new@test.com', role: 'producer-user' });

      expect(result.data).toEqual(invitation);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('org_invitations');
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.inviteMember({ org_id: 'org-1', email: 'test@test.com', role: 'producer-user' });

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('getPendingInvitations', () => {
    it('should return pending invitations for an org', async () => {
      const invitations = [
        { id: 'inv-1', org_id: 'org-1', invited_email: 'a@test.com', status: 'pending' },
        { id: 'inv-2', org_id: 'org-1', invited_email: 'b@test.com', status: 'pending' },
      ];
      mockSupabaseQuery.order.mockResolvedValueOnce({ data: invitations, error: null });

      const result = await orgService.getPendingInvitations('org-1');

      expect(result.data).toEqual(invitations);
      expect(result.error).toBeNull();
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('org_id', 'org-1');
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('status', 'pending');
    });

    it('should return empty array when no pending invitations', async () => {
      mockSupabaseQuery.order.mockResolvedValueOnce({ data: [], error: null });

      const result = await orgService.getPendingInvitations('org-1');

      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
    });
  });

  describe('revokeInvitation', () => {
    it('should revoke a pending invitation', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: { id: 'inv-1', status: 'revoked' }, error: null });

      const result = await orgService.revokeInvitation('inv-1');

      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('org_invitations');
    });

    it('should propagate errors for non-existent invitation', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'Not found' } });

      const result = await orgService.revokeInvitation('non-existent');

      expect(result.error).toBeTruthy();
    });
  });

  describe('acceptInvitation', () => {
    it('should accept an invitation by token via accept_org_invitation RPC', async () => {
      const member = { id: 'mem-1', org_id: 'org-1', user_id: 'user-123', role: 'producer-user', is_active: true };
      mockSupabase.rpc.mockResolvedValueOnce({ data: member, error: null });

      const result = await orgService.acceptInvitation('valid-token');

      expect(mockSupabase.rpc).toHaveBeenCalledWith('accept_org_invitation', {
        invite_token: 'valid-token',
      });
      expect(result.data).toEqual(member);
      expect(result.error).toBeNull();
    });

    it('should return RPC error when accept_org_invitation fails', async () => {
      mockSupabase.rpc.mockResolvedValueOnce({
        data: null,
        error: { message: 'Invitation has expired' },
      });

      const result = await orgService.acceptInvitation('expired-token');

      expect(result.data).toBeNull();
      expect(result.error).toEqual({ message: 'Invitation has expired' });
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.acceptInvitation('some-token');

      expect(result.data).toBeNull();
      expect(result.error).toEqual({ message: 'User not authenticated' });
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
    });
  });
});
