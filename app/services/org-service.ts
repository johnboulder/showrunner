import { supabase } from '../config/supabase';
import type {
  Organization,
  OrganizationMember,
  OrgInvitation,
  UserPreference,
  CreateOrgData,
  InviteMemberData,
  OrgRole,
} from '~/types/org-types';

export class OrgService {
  private supabaseClient: any;

  constructor(supabaseClient: any = supabase) {
    this.supabaseClient = supabaseClient;
  }

  private async getCurrentUserId(): Promise<string | null> {
    const { data: { user } } = await this.supabaseClient.auth.getUser();
    return user?.id ?? null;
  }

  // --- Organization CRUD (T019) ---

  async createOrganization(data: CreateOrgData): Promise<{ data: Organization | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data: org, error } = await this.supabaseClient
      .from('organizations')
      .insert({ name: data.name, description: data.description ?? null, created_by: userId })
      .select()
      .single();

    return { data: org, error };
  }

  async getUserOrganizations(): Promise<{ data: Organization[] | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await this.supabaseClient
      .from('organizations')
      .select('*')
      .eq('is_archived', false)
      .order('name');

    return { data: data ?? [], error };
  }

  async getOrganization(orgId: string): Promise<{ data: Organization | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .from('organizations')
      .select('*')
      .eq('id', orgId)
      .single();

    return { data, error };
  }

  async updateOrganization(orgId: string, data: Partial<CreateOrgData>): Promise<{ data: Organization | null; error: any }> {
    const { data: org, error } = await this.supabaseClient
      .from('organizations')
      .update(data)
      .eq('id', orgId)
      .select()
      .single();

    return { data: org, error };
  }

  async archiveOrganization(orgId: string): Promise<{ data: Organization | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data: org, error } = await this.supabaseClient
      .from('organizations')
      .update({ is_archived: true, archived_at: new Date().toISOString(), archived_by: userId })
      .eq('id', orgId)
      .select()
      .single();

    return { data: org, error };
  }

  async restoreOrganization(orgId: string): Promise<{ data: Organization | null; error: any }> {
    const { data: org, error } = await this.supabaseClient
      .from('organizations')
      .update({ is_archived: false, archived_at: null, archived_by: null })
      .eq('id', orgId)
      .select()
      .single();

    return { data: org, error };
  }

  // --- Membership Management (T020) ---

  async getOrgMembers(orgId: string): Promise<{ data: OrganizationMember[] | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .from('organization_members')
      .select('*')
      .eq('org_id', orgId)
      .eq('is_active', true)
      .order('joined_at');

    return { data: data ?? [], error };
  }

  async updateMemberRole(memberId: string, role: OrgRole): Promise<{ data: OrganizationMember | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .from('organization_members')
      .update({ role })
      .eq('id', memberId)
      .select()
      .single();

    return { data, error };
  }

  async removeMember(memberId: string): Promise<{ data: null; error: any }> {
    const { error } = await this.supabaseClient
      .from('organization_members')
      .update({ is_active: false })
      .eq('id', memberId)
      .select()
      .single();

    return { data: null, error };
  }

  // --- Invitation Management (T021) ---

  async inviteMember(data: InviteMemberData): Promise<{ data: OrgInvitation | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    // Check for existing pending invite
    const { data: existingInvite } = await this.supabaseClient
      .from('org_invitations')
      .select('id')
      .eq('org_id', data.org_id)
      .eq('invited_email', data.email)
      .eq('status', 'pending')
      .single();

    if (existingInvite) {
      return { data: null, error: { message: 'A pending invitation already exists for this email' } };
    }

    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const { data: invitation, error } = await this.supabaseClient
      .from('org_invitations')
      .insert({
        org_id: data.org_id,
        invited_by: userId,
        invited_email: data.email,
        role: data.role,
        token,
        status: 'pending',
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    return { data: invitation, error };
  }

  async getPendingInvitations(orgId: string): Promise<{ data: OrgInvitation[] | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .from('org_invitations')
      .select('*')
      .eq('org_id', orgId)
      .eq('status', 'pending')
      .order('created_at');

    return { data: data ?? [], error };
  }

  async revokeInvitation(invitationId: string): Promise<{ data: null; error: any }> {
    const { error } = await this.supabaseClient
      .from('org_invitations')
      .update({ status: 'revoked' })
      .eq('id', invitationId)
      .select()
      .single();

    return { data: null, error };
  }

  async acceptInvitation(token: string): Promise<{ data: OrganizationMember | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    // Find the invitation by token
    const { data: invitation, error: findError } = await this.supabaseClient
      .from('org_invitations')
      .select('*')
      .eq('token', token)
      .single();

    if (findError || !invitation) {
      return { data: null, error: findError ?? { message: 'Invitation not found' } };
    }

    // Check if already revoked
    if (invitation.status !== 'pending') {
      return { data: null, error: { message: `Invitation is ${invitation.status}` } };
    }

    // Check expiry
    if (new Date(invitation.expires_at) < new Date()) {
      return { data: null, error: { message: 'Invitation has expired' } };
    }

    // Create the membership
    const { data: member, error: memberError } = await this.supabaseClient
      .from('organization_members')
      .insert({
        org_id: invitation.org_id,
        user_id: userId,
        role: invitation.role,
        is_active: true,
        invited_by: invitation.invited_by,
      })
      .select()
      .single();

    if (memberError) {
      return { data: null, error: memberError };
    }

    // Mark invitation as accepted
    await this.supabaseClient
      .from('org_invitations')
      .update({ status: 'accepted', accepted_at: new Date().toISOString() })
      .eq('id', invitation.id)
      .select()
      .single();

    return { data: member, error: null };
  }

  // --- Feature 007: User preferences (DB persistence) ---

  async getUserPreferences(): Promise<{ data: UserPreference | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) return { data: null, error: { message: 'User not authenticated' } };
    const { data, error } = await this.supabaseClient
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();
    if (error?.code === 'PGRST116') return { data: null, error: null };
    return { data, error };
  }

  async upsertUserPreferences(activeOrgId: string): Promise<{ data: UserPreference | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) return { data: null, error: { message: 'User not authenticated' } };
    const { data, error } = await this.supabaseClient
      .from('user_preferences')
      .upsert({ user_id: userId, active_org_id: activeOrgId, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      .select()
      .single();
    return { data, error };
  }

  // --- Feature 007: Email-to-userId lookup ---

  async getUserIdByEmail(email: string): Promise<{ data: string | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .rpc('get_user_id_by_email', { lookup_email: email });
    return { data: data ?? null, error };
  }

  // --- Feature 007: Add existing user directly ---

  async addExistingMember(orgId: string, userId: string, invitedBy: string): Promise<{ data: OrganizationMember | null; error: any }> {
    const currentUserId = await this.getCurrentUserId();
    if (!currentUserId) return { data: null, error: { message: 'User not authenticated' } };
    const { data, error } = await this.supabaseClient
      .from('organization_members')
      .insert({ org_id: orgId, user_id: userId, role: 'producer-user' as OrgRole, is_active: true, invited_by: invitedBy })
      .select()
      .single();
    return { data, error };
  }

  // --- Feature 007: Read-only token lookup (no consumption) ---

  async getInvitationByToken(token: string): Promise<{ data: OrgInvitation | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .from('org_invitations')
      .select('*')
      .eq('token', token)
      .single();
    if (error || !data) return { data: null, error };
    if (data.status === 'revoked' || data.status === 'accepted') return { data: null, error: null };
    if (new Date(data.expires_at) < new Date()) return { data: null, error: null };
    return { data, error: null };
  }

  // --- Feature 007: Resend invitation with new token ---

  async resendInvitation(invitationId: string): Promise<{ data: OrgInvitation | null; error: any }> {
    const newToken = crypto.randomUUID();
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + 7);
    const { data, error } = await this.supabaseClient
      .from('org_invitations')
      .update({ token: newToken, expires_at: newExpiry.toISOString(), status: 'pending' })
      .eq('id', invitationId)
      .select()
      .single();
    return { data, error };
  }
}

export const orgService = new OrgService();
