import { supabase } from '../config/supabase';

export interface Show {
  id: string;
  created_by: string;
  org_id: string;
  title: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface ShowInstance {
  id: string;
  show_id: string;
  created_by: string;
  show_date: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  performers?: ShowInstancePerformer[]; // Optional joined performers
}

export interface ShowInstancePerformer {
  id: string;
  show_instance_id: string;
  performer_id: string;
  position: number; // Explicit ordering for drag-and-drop
  performance_role?: string; // e.g., 'headliner', 'opener', 'host', 'feature', 'guest'
  booking_status: 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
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
  performance_role?: string;
  booking_status?: 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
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
}

export interface CreateShowInstanceData {
  show_id: string;
  show_date: string;
  notes?: string;
}

export const showsService = {
  // Shows CRUD operations
  async getShows(orgId?: string): Promise<{ data: Show[] | null; error: any }> {
    let query = supabase
      .from('shows')
      .select('*');

    if (orgId) {
      query = query.eq('org_id', orgId);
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

  async updateShow(id: string, showData: Partial<CreateShowData>): Promise<{ data: Show | null; error: any }> {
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

  async updateShowInstance(id: string, instanceData: Partial<CreateShowInstanceData>): Promise<{ data: ShowInstance | null; error: any }> {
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
    status: 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'completed'
  ): Promise<{ data: ShowInstancePerformer | null; error: any }> {
    const updates: any = {
      booking_status: status,
      updated_at: new Date().toISOString()
    };

    // Set timestamp fields based on status
    if (status === 'confirmed' && !updates.confirmed_at) {
      updates.confirmed_at = new Date().toISOString();
    } else if (status === 'cancelled' && !updates.cancelled_at) {
      updates.cancelled_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('show_instance_performers')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    return { data, error };
  }
};

