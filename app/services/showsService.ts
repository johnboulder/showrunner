import { supabase } from '../config/supabase';

export interface Show {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  category?: ShowCategory;
  genre?: string;
  duration_minutes?: number;
  venue_requirements?: string[];
  ticket_price?: number;
  max_capacity?: number;
  status: ShowStatus;
  created_at: string;
  updated_at: string;
}

export interface ShowInstance {
  id: string;
  show_id: string;
  user_id: string;
  show_date: string;
  venue_id?: string;
  venue_name?: string;
  venue_address?: string;
  ticket_price?: number;
  max_capacity?: number;
  tickets_sold?: number;
  revenue?: number;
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
  fee?: number;
  status: 'confirmed' | 'pending' | 'declined';
}

export interface Venue {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  capacity: number;
  contact_email?: string;
  contact_phone?: string;
  amenities?: string[];
  hourly_rate?: number;
}

export interface ShowAnalytics {
  totalShows: number;
  totalInstances: number;
  upcomingInstances: number;
  totalRevenue: number;
  averageTicketPrice: number;
  totalTicketsSold: number;
  topVenues: Array<{ venue: string; count: number }>;
  revenueByMonth: Array<{ month: string; revenue: number }>;
  performancesByStatus: Record<InstanceStatus, number>;
}

export type ShowCategory = 
  | 'comedy' 
  | 'music' 
  | 'theater' 
  | 'dance' 
  | 'spoken_word' 
  | 'variety' 
  | 'other';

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
  | 'cancelled';

export interface CreateShowData {
  title: string;
  description?: string;
  category?: ShowCategory;
  genre?: string;
  duration_minutes?: number;
  venue_requirements?: string[];
  ticket_price?: number;
  max_capacity?: number;
  status?: ShowStatus;
}

export interface CreateShowInstanceData {
  show_id: string;
  show_date: string;
  venue_id?: string;
  venue_name?: string;
  venue_address?: string;
  ticket_price?: number;
  max_capacity?: number;
  status?: InstanceStatus;
  notes?: string;
}

export interface UpdateShowInstanceData extends Partial<CreateShowInstanceData> {
  tickets_sold?: number;
  revenue?: number;
  performers?: PerformerAssignment[];
}

export interface ShowSearchFilters {
  category?: ShowCategory[];
  status?: ShowStatus[];
  genre?: string;
  priceRange?: { min?: number; max?: number };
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
    // For now, return mock data with enhanced features
    const mockShows: Show[] = [
      {
        id: '1',
        user_id: 'user1',
        title: 'Comedy Night Spectacular',
        description: 'A hilarious evening of stand-up comedy featuring local and touring comedians.',
        category: 'comedy',
        genre: 'Stand-up',
        duration_minutes: 120,
        venue_requirements: ['microphone', 'stage lighting', 'sound system'],
        ticket_price: 25.00,
        max_capacity: 200,
        status: 'active',
        created_at: '2024-10-01T10:00:00Z',
        updated_at: '2024-10-01T10:00:00Z'
      },
      {
        id: '2',
        user_id: 'user1',
        title: 'Jazz Under the Stars',
        description: 'Smooth jazz performances in an intimate outdoor setting.',
        category: 'music',
        genre: 'Jazz',
        duration_minutes: 90,
        venue_requirements: ['outdoor stage', 'weather contingency'],
        ticket_price: 35.00,
        max_capacity: 150,
        status: 'active',
        created_at: '2024-10-02T14:00:00Z',
        updated_at: '2024-10-02T14:00:00Z'
      },
      {
        id: '3',
        user_id: 'user1',
        title: 'Theater Workshop Series',
        description: 'Educational theater workshops for aspiring actors and directors.',
        category: 'theater',
        genre: 'Educational',
        duration_minutes: 180,
        venue_requirements: ['rehearsal space', 'props storage'],
        ticket_price: 45.00,
        max_capacity: 30,
        status: 'draft',
        created_at: '2024-10-03T09:00:00Z',
        updated_at: '2024-10-03T09:00:00Z'
      }
    ];

    // Apply filters if provided
    let filteredShows = mockShows;
    if (filters) {
      if (filters.category) {
        filteredShows = filteredShows.filter(show => 
          filters.category!.includes(show.category!)
        );
      }
      if (filters.status) {
        filteredShows = filteredShows.filter(show => 
          filters.status!.includes(show.status)
        );
      }
      if (filters.genre) {
        filteredShows = filteredShows.filter(show => 
          show.genre?.toLowerCase().includes(filters.genre!.toLowerCase())
        );
      }
      if (filters.priceRange) {
        filteredShows = filteredShows.filter(show => {
          const price = show.ticket_price || 0;
          const min = filters.priceRange!.min || 0;
          const max = filters.priceRange!.max || Infinity;
          return price >= min && price <= max;
        });
      }
    }

    return { data: filteredShows, error: null };
  },

  async getShowInstancesEnhanced(showId: string): Promise<{ data: ShowInstance[] | null; error: any }> {
    // Mock enhanced show instances with full data
    const mockInstances: ShowInstance[] = [
      {
        id: '1',
        show_id: showId,
        user_id: 'user1',
        show_date: '2024-10-25T19:30:00Z',
        venue_id: 'venue1',
        venue_name: 'The Laugh Track',
        venue_address: '123 Comedy Lane, Austin, TX',
        ticket_price: 25.00,
        max_capacity: 200,
        tickets_sold: 175,
        revenue: 4375.00,
        status: 'confirmed',
        notes: 'Special Halloween theme show',
        performers: [
          {
            id: 'pa1',
            performer_id: 'p1',
            performer_name: 'Sarah Johnson',
            role: 'Headliner',
            fee: 500,
            status: 'confirmed'
          },
          {
            id: 'pa2',
            performer_id: 'p2',
            performer_name: 'Mike Chen',
            role: 'Opening Act',
            fee: 150,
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
        venue_id: 'venue2',
        venue_name: 'Downtown Theater',
        venue_address: '456 Main St, Austin, TX',
        ticket_price: 30.00,
        max_capacity: 150,
        tickets_sold: 89,
        revenue: 2670.00,
        status: 'scheduled',
        notes: 'Thanksgiving special event',
        performers: [
          {
            id: 'pa3',
            performer_id: 'p3',
            performer_name: 'Alex Rivera',
            role: 'Featured Comedian',
            fee: 400,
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
        capacity: 200,
        contact_email: 'booking@laughtrack.com',
        contact_phone: '(512) 555-0123',
        amenities: ['sound system', 'stage lighting', 'bar service', 'parking'],
        hourly_rate: 150
      },
      {
        id: 'venue2',
        name: 'Downtown Theater',
        address: '456 Main St',
        city: 'Austin',
        state: 'TX',
        capacity: 150,
        contact_email: 'events@downtowntheater.com',
        contact_phone: '(512) 555-0456',
        amenities: ['professional sound', 'theatrical lighting', 'dressing rooms'],
        hourly_rate: 200
      },
      {
        id: 'venue3',
        name: 'Jazz Garden Outdoor',
        address: '789 Music Way',
        city: 'Austin',
        state: 'TX',
        capacity: 100,
        contact_email: 'info@jazzgarden.com',
        contact_phone: '(512) 555-0789',
        amenities: ['outdoor stage', 'weather tent', 'garden setting'],
        hourly_rate: 100
      }
    ];

    return { data: mockVenues, error: null };
  },

  async getShowAnalytics(showId?: string): Promise<{ data: ShowAnalytics | null; error: any }> {
    const mockAnalytics: ShowAnalytics = {
      totalShows: 12,
      totalInstances: 34,
      upcomingInstances: 8,
      totalRevenue: 45680.50,
      averageTicketPrice: 28.75,
      totalTicketsSold: 1587,
      topVenues: [
        { venue: 'The Laugh Track', count: 12 },
        { venue: 'Downtown Theater', count: 8 },
        { venue: 'Jazz Garden Outdoor', count: 6 }
      ],
      revenueByMonth: [
        { month: 'Aug 2024', revenue: 12450.00 },
        { month: 'Sep 2024', revenue: 18230.50 },
        { month: 'Oct 2024', revenue: 15000.00 }
      ],
      performancesByStatus: {
        scheduled: 8,
        confirmed: 15,
        in_progress: 0,
        completed: 9,
        cancelled: 2
      }
    };

    return { data: mockAnalytics, error: null };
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

  async recordTicketSales(instanceId: string, ticketsSold: number, revenue: number): Promise<{ data: ShowInstance | null; error: any }> {
    console.log(`Recording ticket sales for instance ${instanceId}: ${ticketsSold} tickets, $${revenue} revenue`);
    return { data: null, error: null };
  }
};