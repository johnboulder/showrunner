import { supabase } from '../config/supabase';

export interface Show {
  id: string;
  created_by: string;
  org_id: string;
  title: string;
  description?: string;
  default_performer_time?: string | null;
  message_template?: string | null;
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
    
    return { data, error };
  },

  async createShow(showData: CreateShowData): Promise<{ data: Show | null; error: any }> {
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
  }
};

