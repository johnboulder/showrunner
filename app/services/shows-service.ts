import { supabase } from '../config/supabase';

export type ShowRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface ShowShare {
  id: string;
  show_id: string;
  user_id: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
  created_at: string;
}

export interface ShareableUser {
  user_id: string;
  email: string;
  org_role: string;
}

export interface ShowPermissions {
  canView: boolean;
  canManageLineup: boolean;
  canManageDates: boolean;
  canEditSettings: boolean;
  canArchiveOrDelete: boolean;
  canManageShares: boolean;
}

export function getShowPermissions(role: ShowRole | null): ShowPermissions {
  if (role === 'owner' || role === 'admin') {
    return {
      canView: true,
      canManageLineup: true,
      canManageDates: true,
      canEditSettings: true,
      canArchiveOrDelete: true,
      canManageShares: true,
    };
  }
  if (role === 'editor') {
    return {
      canView: true,
      canManageLineup: true,
      canManageDates: true,
      canEditSettings: true,
      canArchiveOrDelete: false,
      canManageShares: false,
    };
  }
  if (role === 'viewer') {
    return {
      canView: true,
      canManageLineup: false,
      canManageDates: false,
      canEditSettings: false,
      canArchiveOrDelete: false,
      canManageShares: false,
    };
  }
  return {
    canView: false,
    canManageLineup: false,
    canManageDates: false,
    canEditSettings: false,
    canArchiveOrDelete: false,
    canManageShares: false,
  };
}

export interface Show {
  id: string;
  created_by: string;
  org_id: string;
  title: string;
  description?: string;
  default_performer_time?: string | null;
  message_template?: string | null;
  booking_message_template?: string | null;
  address?: string | null;
  call_time_offset_minutes?: number | null;
  is_archived?: boolean;
  archived_at?: string | null;
  archived_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShowInstance {
  id: string;
  show_id: string;
  created_by: string;
  show_date: string;
  notes?: string;
  ticket_url?: string | null;
  created_at: string;
  updated_at: string;
  performers?: ShowInstancePerformer[]; // Optional joined performers
}

export type BookingStatus = 'pending' | 'confirmed' | 'dropped' | 'declined' | 'cancelled' | 'completed';

export interface BookingHistoryRow {
  id: string;
  show_instance_id: string;
  performer_id: string;
  booking_status: BookingStatus;
  performance_role?: string | null;
  show_id: string;
  show_date: string;
}

export interface ShowInstancePerformer {
  id: string;
  show_instance_id: string;
  performer_id: string;
  position: number; // Explicit ordering for drag-and-drop
  performance_role?: string | null; // e.g., 'headliner', 'opener', 'host', 'feature', 'guest', 'backup'
  booking_status: BookingStatus;
  payment_amount?: number;
  payment_currency: string;
  payment_status: 'unpaid' | 'pending' | 'paid' | 'refunded';
  set_duration_minutes?: number;
  performance_time?: string;
  notes?: string;
  invited_at: string;
  confirmed_at?: string;
  cancelled_at?: string;
  created_at: string;
  updated_at: string;
  // Joined performer profile data (optional)
  performer_profile?: {
    id: string;
    user_id: string;
    stage_name?: string;
    bio?: string;
    specialties: string[];
    hourly_rate?: number;
    profile_image_url?: string;
  };
}

export interface CreateShowInstancePerformerData {
  show_instance_id: string;
  performer_id: string;
  position: number; // Position in lineup (0-indexed)
  performance_role?: string | null;
  booking_status?: BookingStatus;
  payment_amount?: number;
  payment_currency?: string;
  payment_status?: 'unpaid' | 'pending' | 'paid' | 'refunded';
  set_duration_minutes?: number;
  performance_time?: string;
  notes?: string;
}

export interface CreateShowData {
  title: string;
  description?: string;
  org_id: string;
  default_performer_time?: string | null;
  message_template?: string | null;
  booking_message_template?: string | null;
  address?: string | null;
  call_time_offset_minutes?: number | null;
}

export interface ShowToBookPerformer {
  id: string;
  show_id: string;
  performer_id: string;
  position: number;
  created_by?: string | null;
  created_at: string;
  performer_profile?: {
    id: string;
    user_id?: string | null;
    stage_name?: string;
    bio?: string;
    specialties: string[];
    profile_image_url?: string;
  };
}

export type UpdateShowData = Partial<Omit<CreateShowData, 'org_id'>>;

export interface CreateShowInstanceData {
  show_id: string;
  show_date: string;
  notes?: string;
  ticket_url?: string | null;
}

export type UpdateShowInstanceData = Partial<Omit<CreateShowInstanceData, 'show_id'>>;

export const showsService = {
  // Shows CRUD operations
  async getShows(
    orgId?: string,
    options?: { includeArchived?: boolean; archivedOnly?: boolean }
  ): Promise<{ data: Show[] | null; error: any }> {
    let query = supabase
      .from('shows')
      .select('*');

    if (orgId) {
      query = query.eq('org_id', orgId);
    }
    if (options?.archivedOnly) {
      query = query.eq('is_archived', true);
    } else if (!options?.includeArchived) {
      query = query.eq('is_archived', false);
    }

    const { data, error } = await query.order('created_at', { ascending: false });
    if (error || !orgId) {
      return { data, error };
    }

    // Merge shows shared with the current user across orgs
    try {
      const authRes = await supabase.auth.getUser();
      const user = authRes?.data?.user;
      if (user) {
        const sharesRes = await supabase
          .from('show_shares')
          .select('show_id')
          .eq('user_id', user.id);
        const sharedIds = (sharesRes?.data ?? []).map((s: any) => s.show_id).filter(Boolean);
        if (sharedIds.length > 0) {
          let sharedQuery = supabase.from('shows').select('*').in('id', sharedIds);
          if (options?.archivedOnly) {
            sharedQuery = sharedQuery.eq('is_archived', true);
          } else if (!options?.includeArchived) {
            sharedQuery = sharedQuery.eq('is_archived', false);
          }
          const { data: sharedShows } = await sharedQuery;
          if (sharedShows && sharedShows.length > 0) {
            const byId = new Map<string, Show>();
            for (const s of data ?? []) byId.set(s.id, s);
            for (const s of sharedShows) byId.set(s.id, s);
            const merged = Array.from(byId.values()).sort(
              (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
            return { data: merged, error: null };
          }
        }
      }
    } catch {
      // Gracefully fall back to org-scoped shows
    }

    return { data, error };
  },

  async createShow(showData: CreateShowData): Promise<{ data: Show | null; error: any }> {
    if (!showData.org_id) {
      return {
        data: null,
        error: { message: 'An active organization is required to create a show.' },
      };
    }

    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await supabase
      .from('shows')
      .insert([
        {
          ...showData,
          created_by: user.id,
        }
      ])
      .select()
      .single();

    return { data, error };
  },

  async updateShow(id: string, showData: UpdateShowData): Promise<{ data: Show | null; error: any }> {
    const { data, error } = await supabase
      .from('shows')
      .update({
        ...showData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    return { data, error };
  },

  async archiveShow(id: string): Promise<{ data: Show | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('shows')
      .update({
        is_archived: true,
        archived_at: now,
        archived_by: user.id,
        updated_at: now,
      })
      .eq('id', id)
      .select()
      .single();
    return { data, error };
  },

  async unarchiveShow(id: string): Promise<{ data: Show | null; error: any }> {
    const { data, error } = await supabase
      .from('shows')
      .update({
        is_archived: false,
        archived_at: null,
        archived_by: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();
    return { data, error };
  },

  async deleteShow(id: string): Promise<{ error: any }> {
    const { error } = await supabase
      .from('shows')
      .delete()
      .eq('id', id);

    return { error };
  },

  // Show instances CRUD operations
  async getShowInstances(showId: string): Promise<{ data: ShowInstance[] | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instances')
      .select('*')
      .eq('show_id', showId)
      .order('show_date', { ascending: true });
    
    return { data, error };
  },

  async createShowInstance(instanceData: CreateShowInstanceData): Promise<{ data: ShowInstance | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await supabase
      .from('show_instances')
      .insert([
        {
          ...instanceData,
          created_by: user.id,
        }
      ])
      .select()
      .single();

    return { data, error };
  },

  async updateShowInstance(id: string, instanceData: UpdateShowInstanceData): Promise<{ data: ShowInstance | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instances')
      .update({
        ...instanceData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    return { data, error };
  },

  async deleteShowInstance(id: string): Promise<{ error: any }> {
    const { error } = await supabase
      .from('show_instances')
      .delete()
      .eq('id', id);

    return { error };
  },

  // Show instance performers CRUD operations
  async getShowInstancePerformers(showInstanceId: string): Promise<{ data: ShowInstancePerformer[] | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instance_performers')
      .select(`
        *,
        performer_profile:performer_profiles!performer_id (
          id,
          user_id,
          stage_name,
          bio,
          specialties,
          hourly_rate,
          profile_image_url
        )
      `)
      .eq('show_instance_id', showInstanceId)
      .order('position', { ascending: true });

    return { data, error };
  },

  // TODO CreateShowInstancePerformerData shouldn't exist, we should be using ShowInstancePerformer
  async addPerformerToShowInstance(performerData: CreateShowInstancePerformerData): Promise<{ data: ShowInstancePerformer | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instance_performers')
      .insert([performerData])
      .select()
      .single();

    return { data, error };
  },

  async updateShowInstancePerformer(id: string, performerData: Partial<CreateShowInstancePerformerData>): Promise<{ data: ShowInstancePerformer | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instance_performers')
      .update({
        ...performerData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select('*')
      .single();

    return { data, error };
  },

  async removePerformerFromShowInstance(id: string): Promise<{ error: any }> {
    const { error } = await supabase
      .from('show_instance_performers')
      .delete()
      .eq('id', id);

    return { error };
  },

  async updatePerformerBookingStatus(
    id: string,
    status: BookingStatus
  ): Promise<{ data: ShowInstancePerformer | null; error: any }> {
    const updates: any = {
      booking_status: status,
      updated_at: new Date().toISOString()
    };

    // Set timestamp fields based on status
    if (status === 'confirmed' && !updates.confirmed_at) {
      updates.confirmed_at = new Date().toISOString();
    } else if ((status === 'cancelled' || status === 'dropped') && !updates.cancelled_at) {
      updates.cancelled_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('show_instance_performers')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    return { data, error };
  },

  async getShowInstancesWithPerformers(showId: string): Promise<{ data: ShowInstance[] | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instances')
      .select(`
        *,
        performers:show_instance_performers (
          *,
          performer_profile:performer_profiles!performer_id (
            id,
            user_id,
            stage_name,
            bio,
            specialties,
            hourly_rate,
            profile_image_url
          )
        )
      `)
      .eq('show_id', showId)
      .order('show_date', { ascending: true });

    if (error || !data) {
      return { data: null, error };
    }

    const sortedInstances: ShowInstance[] = data.map((instance: ShowInstance) => ({
      ...instance,
      performers: [...(instance.performers ?? [])].sort((a, b) => a.position - b.position),
    }));

    return { data: sortedInstances, error: null };
  },

  async getOrgBookingHistory(orgId?: string): Promise<{ data: BookingHistoryRow[] | null; error: any }> {
    let query = supabase
      .from('show_instance_performers')
      .select(`
        id,
        show_instance_id,
        performer_id,
        booking_status,
        performance_role,
        show_instance:show_instances!inner (
          id,
          show_id,
          show_date,
          show:shows!inner (
            org_id
          )
        )
      `);

    if (orgId) {
      query = query.eq('show_instance.show.org_id', orgId);
    }

    const { data, error } = await query;

    if (error || !data) {
      return { data: null, error };
    }

    const rows: BookingHistoryRow[] = data.map((row: any) => {
      const showInstance = Array.isArray(row.show_instance) ? row.show_instance[0] : row.show_instance;
      return {
        id: row.id,
        show_instance_id: row.show_instance_id,
        performer_id: row.performer_id,
        booking_status: row.booking_status,
        performance_role: row.performance_role ?? null,
        show_id: showInstance?.show_id ?? '',
        show_date: showInstance?.show_date ?? '',
      };
    });

    return { data: rows, error: null };
  },

  async reorderShowInstancePerformers(
    updates: Array<{ id: string; position: number }>
  ): Promise<{ error: any }> {
    const results = await Promise.all(
      updates.map((u) => this.updateShowInstancePerformer(u.id, { position: u.position }))
    );
    const failed = results.find((r) => r.error);
    return { error: failed?.error ?? null };
  },

  async getShareableOrgUsers(orgId: string): Promise<{ data: ShareableUser[] | null; error: any }> {
    const { data, error } = await supabase.rpc('get_shareable_org_users', {
      target_org_id: orgId,
    });
    return { data: data as ShareableUser[] | null, error };
  },

  async getShowShares(showId: string): Promise<{ data: ShowShare[] | null; error: any }> {
    const { data, error } = await supabase.rpc('get_show_shares_with_users', {
      target_show_id: showId,
    });
    return { data: data as ShowShare[] | null, error };
  },

  async shareShowByEmail(
    showId: string,
    email: string,
    role: 'admin' | 'editor' | 'viewer'
  ): Promise<{ data: ShowShare | null; error: any }> {
    const { data, error } = await supabase.rpc('share_show_by_email', {
      target_show_id: showId,
      target_email: email,
      target_role: role,
    });
    if (error) {
      return { data: null, error };
    }
    const row = Array.isArray(data) ? data[0] ?? null : data;
    return { data: row as ShowShare | null, error: null };
  },

  async updateShowShareRole(
    shareId: string,
    role: 'admin' | 'editor' | 'viewer'
  ): Promise<{ data: any; error: any }> {
    const { data, error } = await supabase
      .from('show_shares')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', shareId)
      .select()
      .single();
    return { data, error };
  },

  async removeShowShare(shareId: string): Promise<{ error: any }> {
    const { error } = await supabase.from('show_shares').delete().eq('id', shareId);
    return { error };
  },

  async duplicateShowInstance(
    sourceInstanceId: string,
    newShowDateIso: string
  ): Promise<{ data: ShowInstance | null; error: any }> {
    const { data: source, error: fetchError } = await supabase
      .from('show_instances')
      .select('*, performers:show_instance_performers(*)')
      .eq('id', sourceInstanceId)
      .single();

    if (fetchError || !source) {
      return { data: null, error: fetchError ?? { message: 'Source show date not found' } };
    }

    const { data: created, error: createError } = await this.createShowInstance({
      show_id: source.show_id,
      show_date: newShowDateIso,
      notes: source.notes ?? undefined,
      ticket_url: null,
    });

    if (createError || !created) {
      return { data: null, error: createError ?? { message: 'Failed to create duplicated show date' } };
    }

    const sourcePerformers: ShowInstancePerformer[] = (source.performers ?? [])
      .filter((p: ShowInstancePerformer) => p.booking_status !== 'dropped')
      .sort((a: ShowInstancePerformer, b: ShowInstancePerformer) => a.position - b.position);

    if (sourcePerformers.length > 0) {
      const insertRows = sourcePerformers.map((p) => ({
        show_instance_id: created.id,
        performer_id: p.performer_id,
        position: p.position,
        performance_role: p.performance_role ?? null,
        booking_status: 'pending' as const,
        payment_currency: p.payment_currency || 'USD',
        payment_status: 'unpaid' as const,
        performance_time: p.performance_time,
        set_duration_minutes: p.set_duration_minutes,
        notes: p.notes,
      }));
      const { error: perfError } = await supabase
        .from('show_instance_performers')
        .insert(insertRows);
      if (perfError) {
        return { data: null, error: perfError };
      }
    }

    const { data: hydrated, error: hydrateError } = await this.getShowInstancesWithPerformers(
      source.show_id
    );
    if (!hydrateError && hydrated) {
      const found = hydrated.find((inst) => inst.id === created.id);
      if (found) return { data: found, error: null };
    }

    return { data: { ...created, performers: [] }, error: null };
  },

  async getToBookPerformers(showId: string): Promise<{ data: ShowToBookPerformer[] | null; error: any }> {
    const { data, error } = await supabase
      .from('show_to_book_performers')
      .select('*, performer_profile:performer_profiles(id, user_id, stage_name, bio, specialties, profile_image_url)')
      .eq('show_id', showId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });

    return { data, error };
  },

  async addToBookPerformer(
    showId: string,
    performerId: string,
    position: number
  ): Promise<{ data: ShowToBookPerformer | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('show_to_book_performers')
      .insert({
        show_id: showId,
        performer_id: performerId,
        position,
        created_by: user?.id ?? null,
      })
      .select('*, performer_profile:performer_profiles(id, user_id, stage_name, bio, specialties, profile_image_url)')
      .single();

    return { data, error };
  },

  async removeToBookPerformer(id: string): Promise<{ error: any }> {
    const { error } = await supabase
      .from('show_to_book_performers')
      .delete()
      .eq('id', id);

    return { error };
  },

  async reorderToBookPerformers(
    updates: Array<{ id: string; position: number }>
  ): Promise<{ error: any }> {
    const results = await Promise.all(
      updates.map((u) =>
        supabase
          .from('show_to_book_performers')
          .update({ position: u.position })
          .eq('id', u.id)
      )
    );
    const failed = results.find((r) => r.error);
    return { error: failed?.error ?? null };
  },
};

