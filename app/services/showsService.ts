import { supabase } from '../config/supabase';

export interface Show {
  id: string;
  user_id: string;
  title: string;
  notes?: string;  // Basic production notes
  status: ShowStatus;
  created_at: string;
  updated_at: string;
}

export interface ShowInstance {
  id: string;
  show_id: string;
  user_id: string;
  show_date: string;
  venue_name?: string;
  venue_address?: string;
  status: InstanceStatus;
  notes?: string;
  performers?: PerformerAssignment[];
  created_at: string;
  updated_at: string;
}

export interface PerformerAssignment {
  id: string;
  performer_id: string;
  performer_name: string;
  role: string;
  status: 'confirmed' | 'pending' | 'declined';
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

export type InstanceStatus = 
  | 'scheduled' 
  | 'confirmed' 
  | 'in_progress' 
  | 'completed' 
  | 'cancelled'
  | 'archived';

export interface CreateShowData {
  title: string;
  notes?: string;
  status?: ShowStatus;
}

export interface CreateShowInstanceData {
  show_id: string;
  show_date: string;
  venue_name?: string;
  venue_address?: string;
  status?: InstanceStatus;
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
    // For now, return mock data with simplified features
    const mockShows: Show[] = [
      {
        id: '1',
        user_id: 'user1',
        title: 'Comedy Night Spectacular',
        notes: 'Stand-up comedy show featuring local performers',
        status: 'active',
        created_at: '2024-10-01T10:00:00Z',
        updated_at: '2024-10-01T10:00:00Z'
      },
      {
        id: '2',
        user_id: 'user1',
        title: 'Open Mic Comedy',
        notes: 'Weekly open mic for new comedians',
        status: 'active',
        created_at: '2024-10-02T14:00:00Z',
        updated_at: '2024-10-02T14:00:00Z'
      },
      {
        id: '3',
        user_id: 'user1',
        title: 'Comedy Workshop',
        notes: 'Workshop for developing comedy material',
        status: 'draft',
        created_at: '2024-10-03T09:00:00Z',
        updated_at: '2024-10-03T09:00:00Z'
      }
    ];

    // Apply filters if provided
    let filteredShows = mockShows;
    if (filters) {
      if (filters.status) {
        filteredShows = filteredShows.filter(show => 
          filters.status!.includes(show.status)
        );
      }
    }

    return { data: filteredShows, error: null };
  },

  async getShowInstancesEnhanced(showId: string): Promise<{ data: ShowInstance[] | null; error: any }> {
    // Mock simplified show instances
    const mockInstances: ShowInstance[] = [
      {
        id: '1',
        show_id: showId,
        user_id: 'user1',
        show_date: '2024-10-25T19:30:00Z',
        venue_name: 'The Laugh Track',
        venue_address: '123 Comedy Lane, Austin, TX',
        status: 'confirmed',
        notes: 'Special Halloween theme show',
        performers: [
          {
            id: 'pa1',
            performer_id: 'p1',
            performer_name: 'Sarah Johnson',
            role: 'Headliner',
            status: 'confirmed'
          },
          {
            id: 'pa2',
            performer_id: 'p2',
            performer_name: 'Mike Chen',
            role: 'Opening Act',
            status: 'confirmed'
          }
        ],
        created_at: '2024-10-01T10:00:00Z',
        updated_at: '2024-10-20T15:30:00Z'
      },
      {
        id: '2',
        show_id: showId,
        user_id: 'user1',
        show_date: '2024-11-15T20:00:00Z',
        venue_name: 'Downtown Theater',
        venue_address: '456 Main St, Austin, TX',
        status: 'scheduled',
        notes: 'Thanksgiving special event',
        performers: [
          {
            id: 'pa3',
            performer_id: 'p3',
            performer_name: 'Alex Rivera',
            role: 'Featured Comedian',
            status: 'pending'
          }
        ],
        created_at: '2024-10-01T10:00:00Z',
        updated_at: '2024-10-01T10:00:00Z'
      }
    ];

    return { data: mockInstances, error: null };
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



  async assignPerformer(instanceId: string, assignment: Omit<PerformerAssignment, 'id'>): Promise<{ data: PerformerAssignment | null; error: any }> {
    const newAssignment: PerformerAssignment = {
      id: `pa_${Date.now()}`,
      ...assignment
    };
    
    console.log('Assigning performer:', newAssignment);
    return { data: newAssignment, error: null };
  },

  async updateInstanceStatus(instanceId: string, status: InstanceStatus): Promise<{ data: ShowInstance | null; error: any }> {
    console.log(`Updating instance ${instanceId} status to ${status}`);
    // Mock successful update
    return { data: null, error: null };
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

    // Create duplicate with new date and reset status
    const duplicateData: CreateShowInstanceData = {
      show_id: originalInstance.show_id,
      show_date: newDate || originalInstance.show_date,
      venue_name: originalInstance.venue_name,
      venue_address: originalInstance.venue_address,
      status: 'scheduled', // Reset to scheduled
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

  async archiveShowInstance(instanceId: string): Promise<{ data: ShowInstance | null; error: any }> {
    // Archive by updating status to archived
    const { data, error } = await supabase
      .from('show_instances')
      .update({
        status: 'archived',
        updated_at: new Date().toISOString()
      })
      .eq('id', instanceId)
      .select()
      .single();

    return { data, error };
  }

};