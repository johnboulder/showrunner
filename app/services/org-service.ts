import { supabase } from '../config/supabase';
import type {
  Organization,
  OrganizationMember,
  OrgInvitation,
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
}

export const orgService = new OrgService();
