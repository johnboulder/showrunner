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
    const { data, error } = await this.supabaseClient.rpc('get_org_members_with_users', {
      target_org_id: orgId,
    });

    if (error) {
      return { data: null, error };
    }

    const members: OrganizationMember[] = (data ?? []).map((row: any) => ({
      id: row.id,
      org_id: row.org_id,
      user_id: row.user_id,
      role: row.role,
      is_active: row.is_active,
      joined_at: row.joined_at,
      invited_by: row.invited_by,
      created_at: row.created_at,
      updated_at: row.updated_at,
      user: { id: row.user_id, email: row.email ?? row.user_id },
    }));

    return { data: members, error: null };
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

    const { data, error } = await this.supabaseClient.rpc('accept_org_invitation', {
      invite_token: token,
    });

    if (error) {
      return { data: null, error };
    }

    return { data, error: null };
  }
}

export const orgService = new OrgService();
