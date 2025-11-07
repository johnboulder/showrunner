import { supabase } from '../config/supabase';

export interface Show {
  id: string;
  user_id: string;
  title: string;
  notes?: string;  // Basic production notes
  status: ShowStatus;
  venue_address?: string;
  default_invite_message?: string;
  default_set_duration_minutes?: number;
  created_at: string;
  updated_at: string;
}

export interface ShowInstance {
  id: string;
  show_id: string;
  user_id: string;
  show_date: string;
  notes?: string;
  performers?: PerformerAssignment[];
  created_at: string;
  updated_at: string;
}

export interface Performer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  bio?: string;
  website_url?: string;
  social_media?: { [key: string]: string };
  preferred_contact_method: 'email' | 'phone' | 'both';
  status: 'active' | 'inactive' | 'pending';
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface PerformerAssignment {
  id: string;
  show_instance_id: string;
  performer_id: string;
  performer_name: string;
  performance_order: number;
  set_duration_minutes: number;
  role: 'comedian' | 'host' | 'feature' | 'headliner' | 'guest';
  status: 'invited' | 'confirmed' | 'declined' | 'no_show';
  invited_at?: string;
  confirmed_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePerformerData {
  name: string;
  email?: string;
  phone?: string;
  bio?: string;
  website_url?: string;
  social_media?: { [key: string]: string };
  preferred_contact_method?: 'email' | 'phone' | 'both';
  status?: 'active' | 'inactive' | 'pending';
  notes?: string;
}

export interface CreatePerformerAssignmentData {
  show_instance_id: string;
  performer_id: string;
  performance_order?: number;
  set_duration_minutes?: number;
  role?: 'comedian' | 'host' | 'feature' | 'headliner' | 'guest';
  status?: 'invited' | 'confirmed' | 'declined' | 'no_show';
  notes?: string;
}

export interface Venue {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  contact_email?: string;
  contact_phone?: string;
}



export type ShowStatus = 
  | 'draft' 
  | 'active' 
  | 'archived' 
  | 'cancelled';



export interface CreateShowData {
  title: string;
  notes?: string;
  status?: ShowStatus;
}

export interface CreateShowInstanceData {
  show_id: string;
  show_date: string;
  notes?: string;
}

export interface UpdateShowInstanceData extends Partial<CreateShowInstanceData> {
  performers?: PerformerAssignment[];
}

export interface ShowSearchFilters {
  status?: ShowStatus[];
}

export const showsService = {
  // Shows CRUD operations
  async getShows(): Promise<{ data: Show[] | null; error: any }> {
    const { data, error } = await supabase
      .from('shows')
      .select('*')
      .order('created_at', { ascending: false });
    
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
          user_id: user.id,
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
          user_id: user.id,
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

  // Enhanced Show Management Methods
  async getShowsWithFilters(filters?: ShowSearchFilters): Promise<{ data: Show[] | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    let query = supabase
      .from('shows')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    // Apply filters if provided
    if (filters?.status && filters.status.length > 0) {
      query = query.in('status', filters.status);
    }

    const { data, error } = await query;

    return { data, error };
  },

  async getShowInstancesEnhanced(showId: string): Promise<{ data: ShowInstance[] | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await supabase
      .from('show_instances')
      .select('*')
      .eq('show_id', showId)
      .eq('user_id', user.id)
      .order('show_date', { ascending: true });

    if (error) {
      return { data: null, error };
    }

    // Transform data to include empty performers array for now
    // TODO: Add performer assignment functionality later
    const enhancedInstances: ShowInstance[] = (data || []).map(instance => ({
      ...instance,
      performers: []
    }));

    return { data: enhancedInstances, error: null };
  },

  async getVenues(): Promise<{ data: Venue[] | null; error: any }> {
    const mockVenues: Venue[] = [
      {
        id: 'venue1',
        name: 'The Laugh Track',
        address: '123 Comedy Lane',
        city: 'Austin',
        state: 'TX',
        contact_email: 'booking@laughtrack.com',
        contact_phone: '(512) 555-0123'
      },
      {
        id: 'venue2',
        name: 'Downtown Theater',
        address: '456 Main St',
        city: 'Austin',
        state: 'TX',
        contact_email: 'events@downtowntheater.com',
        contact_phone: '(512) 555-0456'
      },
      {
        id: 'venue3',
        name: 'Jazz Garden Outdoor',
        address: '789 Music Way',
        city: 'Austin',
        state: 'TX',
        contact_email: 'info@jazzgarden.com',
        contact_phone: '(512) 555-0789'
      }
    ];

    return { data: mockVenues, error: null };
  },



  // Performer Management
  async getPerformers(): Promise<{ data: Performer[] | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    // Get performers that are assigned to this user's shows
    const { data, error } = await supabase
      .from('performers')
      .select(`
        *,
        show_instance_performers!inner(
          show_instances!inner(
            user_id
          )
        )
      `)
      .eq('show_instance_performers.show_instances.user_id', user.id)
      .order('name', { ascending: true });
    
    return { data, error };
  },

  async createPerformer(performerData: CreatePerformerData): Promise<{ data: Performer | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await supabase
      .from('performers')
      .insert([performerData])
      .select()
      .single();

    return { data, error };
  },

  async updatePerformer(id: string, performerData: Partial<CreatePerformerData>): Promise<{ data: Performer | null; error: any }> {
    const { data, error } = await supabase
      .from('performers')
      .update({
        ...performerData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    return { data, error };
  },

  async deletePerformer(id: string): Promise<{ error: any }> {
    const { error } = await supabase
      .from('performers')
      .delete()
      .eq('id', id);

    return { error };
  },

  // Performer Assignment Management
  async getPerformerAssignments(instanceId: string): Promise<{ data: PerformerAssignment[] | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instance_performers')
      .select(`
        *,
        performers!inner(name)
      `)
      .eq('show_instance_id', instanceId)
      .order('performance_order', { ascending: true });
    
    return { data, error };
  },

  async assignPerformer(assignmentData: CreatePerformerAssignmentData): Promise<{ data: PerformerAssignment | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data, error } = await supabase
      .from('show_instance_performers')
      .insert([
        {
          ...assignmentData,
          user_id: user.id,
        }
      ])
      .select()
      .single();

    return { data, error };
  },

  async updatePerformerAssignment(id: string, assignmentData: Partial<CreatePerformerAssignmentData>): Promise<{ data: PerformerAssignment | null; error: any }> {
    const { data, error } = await supabase
      .from('show_instance_performers')
      .update({
        ...assignmentData,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    return { data, error };
  },

  async removePerformerAssignment(id: string): Promise<{ error: any }> {
    const { error } = await supabase
      .from('show_instance_performers')
      .delete()
      .eq('id', id);

    return { error };
  },

  async reorderPerformers(instanceId: string, performerOrders: Array<{ id: string; order: number }>): Promise<{ error: any }> {
    const updates = performerOrders.map(({ id, order }) =>
      supabase
        .from('show_instance_performers')
        .update({ 
          performance_order: order,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .eq('show_instance_id', instanceId)
    );

    const results = await Promise.all(updates);
    const error = results.find(result => result.error)?.error;

    return { error };
  },

  async invitePerformer(assignmentId: string): Promise<{ error: any }> {
    // Mock invite functionality - will be implemented later
    console.log('Sending invite to performer assignment:', assignmentId);
    
    const { data, error } = await supabase
      .from('show_instance_performers')
      .update({
        status: 'invited',
        invited_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', assignmentId);

    return { error };
  },

  async inviteAllPerformers(instanceId: string): Promise<{ error: any }> {
    // Mock bulk invite functionality - will be implemented later
    console.log('Sending invites to all performers for instance:', instanceId);
    
    const { data, error } = await supabase
      .from('show_instance_performers')
      .update({
        status: 'invited',
        invited_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('show_instance_id', instanceId)
      .neq('status', 'invited'); // Don't re-invite already invited performers

    return { error };
  },



  async duplicateShowInstance(instanceId: string, newDate?: string): Promise<{ data: ShowInstance | null; error: any }> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    // First get the original instance
    const { data: originalInstance, error: fetchError } = await supabase
      .from('show_instances')
      .select('*')
      .eq('id', instanceId)
      .single();

    if (fetchError || !originalInstance) {
      return { data: null, error: fetchError || { message: 'Instance not found' } };
    }

    // Create duplicate with new date
    const duplicateData: CreateShowInstanceData = {
      show_id: originalInstance.show_id,
      show_date: newDate || originalInstance.show_date,
      notes: originalInstance.notes
    };

    const { data, error } = await supabase
      .from('show_instances')
      .insert([
        {
          ...duplicateData,
          user_id: user.id,
        }
      ])
      .select()
      .single();

    return { data, error };
  },



};