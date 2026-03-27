// OrgService Unit Tests - Following TDD Constitutional Requirement
// Tests for T010 (CRUD), T011 (Membership), T012 (Invitations)

const mockSupabaseQuery = {
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  upsert: jest.fn().mockReturnThis(),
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
    mockSupabaseQuery.upsert.mockReturnThis();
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
    mockSupabase.rpc.mockResolvedValue({ data: null, error: null });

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
    it('should return active members of an organization', async () => {
      const members = [
        { id: 'mem-1', org_id: 'org-1', user_id: 'user-1', role: 'producer-admin', is_active: true },
        { id: 'mem-2', org_id: 'org-1', user_id: 'user-2', role: 'producer-user', is_active: true },
      ];
      mockSupabaseQuery.order.mockResolvedValueOnce({ data: members, error: null });

      const result = await orgService.getOrgMembers('org-1');

      expect(result.data).toEqual(members);
      expect(result.error).toBeNull();
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('org_id', 'org-1');
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('is_active', true);
    });

    it('should return empty array when no members found', async () => {
      mockSupabaseQuery.order.mockResolvedValueOnce({ data: [], error: null });

      const result = await orgService.getOrgMembers('org-1');

      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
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
      // First single() = duplicate check returns no duplicate; second single() = created invitation
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } });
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
    it('should accept an invitation by token', async () => {
      const member = { id: 'mem-1', org_id: 'org-1', user_id: 'user-123', role: 'producer-user', is_active: true };
      // First call: find the invitation
      mockSupabaseQuery.single.mockResolvedValueOnce({
        data: { id: 'inv-1', org_id: 'org-1', role: 'producer-user', status: 'pending', expires_at: '2099-12-31' },
        error: null,
      });
      // Second call: insert member
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: member, error: null });
      // Third call: update invitation status
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: { id: 'inv-1', status: 'accepted' }, error: null });

      const result = await orgService.acceptInvitation('valid-token');

      expect(result.data).toBeTruthy();
      expect(result.error).toBeNull();
    });

    it('should fail for expired invitation', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({
        data: { id: 'inv-1', org_id: 'org-1', role: 'producer-user', status: 'pending', expires_at: '2020-01-01' },
        error: null,
      });

      const result = await orgService.acceptInvitation('expired-token');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
      expect(result.error.message).toContain('expired');
    });

    it('should fail for revoked invitation', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({
        data: { id: 'inv-1', org_id: 'org-1', status: 'revoked', expires_at: '2099-12-31' },
        error: null,
      });

      const result = await orgService.acceptInvitation('revoked-token');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.acceptInvitation('some-token');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  // --- Feature 007: New methods (T003) ---

  describe('getUserPreferences', () => {
    it('should return user preferences when they exist', async () => {
      const prefs = { id: 'pref-1', user_id: 'user-123', active_org_id: 'org-1', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: prefs, error: null });

      const result = await orgService.getUserPreferences();

      expect(result.data).toEqual(prefs);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('user_preferences');
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('user_id', 'user-123');
    });

    it('should return null data when no preferences exist', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } });

      const result = await orgService.getUserPreferences();

      expect(result.data).toBeNull();
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.getUserPreferences();

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('upsertUserPreferences', () => {
    it('should upsert active org ID for current user', async () => {
      const prefs = { id: 'pref-1', user_id: 'user-123', active_org_id: 'org-2', created_at: '2026-01-01', updated_at: '2026-01-01' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: prefs, error: null });

      const result = await orgService.upsertUserPreferences('org-2');

      expect(result.data).toEqual(prefs);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('user_preferences');
    });

    it('should fail when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.upsertUserPreferences('org-1');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('getUserIdByEmail', () => {
    it('should return a user ID when email matches an existing account', async () => {
      mockSupabase.rpc = jest.fn().mockResolvedValueOnce({ data: 'user-456', error: null });

      const result = await orgService.getUserIdByEmail('existing@test.com');

      expect(result.data).toBe('user-456');
      expect(result.error).toBeNull();
      expect(mockSupabase.rpc).toHaveBeenCalledWith('get_user_id_by_email', { lookup_email: 'existing@test.com' });
    });

    it('should return null data when email has no account', async () => {
      mockSupabase.rpc = jest.fn().mockResolvedValueOnce({ data: null, error: null });

      const result = await orgService.getUserIdByEmail('unknown@test.com');

      expect(result.data).toBeNull();
      expect(result.error).toBeNull();
    });

    it('should propagate RPC errors', async () => {
      mockSupabase.rpc = jest.fn().mockResolvedValueOnce({ data: null, error: { message: 'RPC failed' } });

      const result = await orgService.getUserIdByEmail('bad@test.com');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('addExistingMember', () => {
    it('should insert a new org member with producer-user role', async () => {
      const member = { id: 'mem-new', org_id: 'org-1', user_id: 'user-456', role: 'producer-user', is_active: true };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: member, error: null });

      const result = await orgService.addExistingMember('org-1', 'user-456', 'user-123');

      expect(result.data).toEqual(member);
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('organization_members');
    });

    it('should propagate duplicate membership errors', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'duplicate key value', code: '23505' } });

      const result = await orgService.addExistingMember('org-1', 'user-456', 'user-123');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });

    it('should fail when current user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      const result = await orgService.addExistingMember('org-1', 'user-456', 'user-123');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('getInvitationByToken', () => {
    it('should return an invitation for a valid pending token', async () => {
      const invitation = { id: 'inv-1', token: 'abc123', status: 'pending', expires_at: '2099-12-31', org_id: 'org-1', invited_email: 'a@test.com' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: invitation, error: null });

      const result = await orgService.getInvitationByToken('abc123');

      expect(result.data).toEqual(invitation);
      expect(result.error).toBeNull();
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('token', 'abc123');
    });

    it('should return null when token is not found', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } });

      const result = await orgService.getInvitationByToken('bad-token');

      expect(result.data).toBeNull();
    });

    it('should return null when invitation is revoked', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: { id: 'inv-1', status: 'revoked', expires_at: '2099-12-31' }, error: null });

      const result = await orgService.getInvitationByToken('revoked-token');

      expect(result.data).toBeNull();
    });

    it('should return null when invitation is expired', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: { id: 'inv-1', status: 'pending', expires_at: '2020-01-01' }, error: null });

      const result = await orgService.getInvitationByToken('expired-token');

      expect(result.data).toBeNull();
    });
  });

  describe('resendInvitation', () => {
    it('should regenerate token, extend expires_at 7 days, reset status to pending', async () => {
      const expires = new Date();
      expires.setDate(expires.getDate() + 7);
      const updated = { id: 'inv-1', token: 'new-uuid', status: 'pending', expires_at: expires.toISOString(), invited_email: 'a@test.com' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: updated, error: null });

      const result = await orgService.resendInvitation('inv-1');

      expect(result.data).toBeTruthy();
      expect(result.data!.status).toBe('pending');
      expect(result.error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('org_invitations');
      expect(mockSupabaseQuery.eq).toHaveBeenCalledWith('id', 'inv-1');
    });

    it('should propagate errors for non-existent invitation', async () => {
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { message: 'Not found' } });

      const result = await orgService.resendInvitation('non-existent');

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
    });
  });

  describe('inviteMember - duplicate pending invitation guard', () => {
    it('should reject if a pending invitation already exists for this email in this org', async () => {
      // First call: check for existing pending invite — returns one
      mockSupabaseQuery.single.mockResolvedValueOnce({
        data: { id: 'existing-inv', org_id: 'org-1', invited_email: 'dup@test.com', status: 'pending' },
        error: null,
      });

      const result = await orgService.inviteMember({ org_id: 'org-1', email: 'dup@test.com', role: 'producer-user' });

      expect(result.data).toBeNull();
      expect(result.error).toBeTruthy();
      expect(result.error.message).toMatch(/pending invitation already exists/i);
    });

    it('should proceed when no existing pending invite for this email', async () => {
      // First call: check for existing — returns none
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } });
      // Second call: insert
      const newInvite = { id: 'inv-new', org_id: 'org-1', invited_email: 'new@test.com', status: 'pending', token: 'tok' };
      mockSupabaseQuery.single.mockResolvedValueOnce({ data: newInvite, error: null });

      const result = await orgService.inviteMember({ org_id: 'org-1', email: 'new@test.com', role: 'producer-user' });

      expect(result.data).toEqual(newInvite);
      expect(result.error).toBeNull();
    });
  });
});
