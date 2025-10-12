import { supabase } from '../config/supabase';

// Calendar and Scheduling Types
export interface ShowEvent {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  venueId?: string;
  venueName?: string;
  venueAddress?: string;
  performerIds: string[];
  performers?: PerformerAssignment[];
  producerId: string;
  status: 'draft' | 'confirmed' | 'cancelled' | 'completed';
  eventType: 'show' | 'rehearsal' | 'meeting' | 'availability_block';
  ticketPrice?: number;
  maxCapacity?: number;
  currentBookings?: number;
  tags: string[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PerformerAssignment {
  performerId: string;
  performerName: string;
  stageName?: string;
  role: string; // 'main', 'supporting', 'backup'
  fee?: number;
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled';
  notes?: string;
}

export interface Venue {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode?: string;
  capacity?: number;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  amenities: string[];
  hourlyRate?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateShowEvent {
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  venueId?: string;
  performerIds?: string[];
  eventType?: 'show' | 'rehearsal' | 'meeting' | 'availability_block';
  ticketPrice?: number;
  maxCapacity?: number;
  tags?: string[];
  notes?: string;
}

export interface CalendarFilters {
  startDate?: Date;
  endDate?: Date;
  eventTypes?: ('show' | 'rehearsal' | 'meeting' | 'availability_block')[];
  statuses?: ('draft' | 'confirmed' | 'cancelled' | 'completed')[];
  performerIds?: string[];
  venueIds?: string[];
  producerId?: string;
  tags?: string[];
}

export interface TimeSlot {
  start: Date;
  end: Date;
  isAvailable: boolean;
  conflictsWith?: string[]; // Event IDs that conflict
  suggestedAlternatives?: Date[];
}

class CalendarService {
  // Get events for a date range
  async getEvents(filters: CalendarFilters = {}): Promise<{ data: ShowEvent[]; error: any }> {
    try {
      // For now, return mock data since we don't have the database set up
      const mockEvents: ShowEvent[] = [
        {
          id: '1',
          title: 'Corporate Holiday Party',
          description: 'Annual company celebration with magic show and entertainment',
          startTime: new Date('2025-10-15T19:00:00'),
          endTime: new Date('2025-10-15T22:00:00'),
          venueId: 'venue-1',
          venueName: 'Grand Ballroom Hotel',
          venueAddress: '123 Main St, Los Angeles, CA',
          performerIds: ['performer-1', 'performer-2'],
          performers: [
            {
              performerId: 'performer-1',
              performerName: 'Magic Mike',
              stageName: 'Magic Mike',
              role: 'main',
              fee: 500,
              status: 'confirmed',
            },
            {
              performerId: 'performer-2',
              performerName: 'Comedy Kate',
              stageName: 'Comedy Kate',
              role: 'supporting',
              fee: 300,
              status: 'confirmed',
            }
          ],
          producerId: 'user-1',
          status: 'confirmed',
          eventType: 'show',
          ticketPrice: 50,
          maxCapacity: 200,
          currentBookings: 150,
          tags: ['corporate', 'holiday', 'magic', 'comedy'],
          notes: 'Setup required 2 hours before event',
          createdAt: new Date('2025-10-01T10:00:00'),
          updatedAt: new Date('2025-10-10T15:30:00'),
        },
        {
          id: '2',
          title: 'Birthday Party - Smith Family',
          description: 'Children\'s birthday party with magic and balloon animals',
          startTime: new Date('2025-10-18T14:00:00'),
          endTime: new Date('2025-10-18T16:00:00'),
          venueId: 'venue-2',
          venueName: 'Smith Residence',
          venueAddress: '456 Oak Ave, Beverly Hills, CA',
          performerIds: ['performer-1'],
          performers: [
            {
              performerId: 'performer-1',
              performerName: 'Magic Mike',
              stageName: 'Magic Mike',
              role: 'main',
              fee: 350,
              status: 'confirmed',
            }
          ],
          producerId: 'user-1',
          status: 'confirmed',
          eventType: 'show',
          ticketPrice: 0, // Private party
          maxCapacity: 25,
          currentBookings: 0,
          tags: ['birthday', 'children', 'private', 'magic'],
          notes: 'Bring portable sound system',
          createdAt: new Date('2025-09-28T11:00:00'),
          updatedAt: new Date('2025-10-08T09:15:00'),
        },
        {
          id: '3',
          title: 'Rehearsal - Holiday Show',
          description: 'Final rehearsal before the corporate holiday party',
          startTime: new Date('2025-10-14T18:00:00'),
          endTime: new Date('2025-10-14T20:00:00'),
          venueId: 'venue-3',
          venueName: 'Studio Space Downtown',
          venueAddress: '789 Arts District, Los Angeles, CA',
          performerIds: ['performer-1', 'performer-2'],
          performers: [
            {
              performerId: 'performer-1',
              performerName: 'Magic Mike',
              stageName: 'Magic Mike',
              role: 'main',
              fee: 0,
              status: 'confirmed',
            },
            {
              performerId: 'performer-2',
              performerName: 'Comedy Kate',
              stageName: 'Comedy Kate',
              role: 'supporting',
              fee: 0,
              status: 'confirmed',
            }
          ],
          producerId: 'user-1',
          status: 'confirmed',
          eventType: 'rehearsal',
          maxCapacity: 10,
          tags: ['rehearsal', 'preparation'],
          notes: 'Bring all props and costumes',
          createdAt: new Date('2025-10-05T14:00:00'),
          updatedAt: new Date('2025-10-10T16:45:00'),
        }
      ];

      // Apply filters
      let filteredEvents = mockEvents;

      if (filters.startDate) {
        filteredEvents = filteredEvents.filter(event => event.startTime >= filters.startDate!);
      }

      if (filters.endDate) {
        filteredEvents = filteredEvents.filter(event => event.endTime <= filters.endDate!);
      }

      if (filters.eventTypes && filters.eventTypes.length > 0) {
        filteredEvents = filteredEvents.filter(event => filters.eventTypes!.includes(event.eventType));
      }

      if (filters.statuses && filters.statuses.length > 0) {
        filteredEvents = filteredEvents.filter(event => filters.statuses!.includes(event.status));
      }

      if (filters.performerIds && filters.performerIds.length > 0) {
        filteredEvents = filteredEvents.filter(event => 
          event.performerIds.some(id => filters.performerIds!.includes(id))
        );
      }

      if (filters.tags && filters.tags.length > 0) {
        filteredEvents = filteredEvents.filter(event =>
          event.tags.some(tag => filters.tags!.includes(tag))
        );
      }

      return { data: filteredEvents, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Create a new event
  async createEvent(eventData: CreateShowEvent): Promise<{ data: ShowEvent | null; error: any }> {
    try {
      // Mock implementation - would normally insert into database
      const newEvent: ShowEvent = {
        id: `event-${Date.now()}`,
        title: eventData.title,
        description: eventData.description,
        startTime: eventData.startTime,
        endTime: eventData.endTime,
        venueId: eventData.venueId,
        performerIds: eventData.performerIds || [],
        performers: [],
        producerId: 'current-user', // Would get from auth context
        status: 'draft',
        eventType: eventData.eventType || 'show',
        ticketPrice: eventData.ticketPrice,
        maxCapacity: eventData.maxCapacity,
        tags: eventData.tags || [],
        notes: eventData.notes,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      return { data: newEvent, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Update an event
  async updateEvent(eventId: string, updates: Partial<CreateShowEvent>): Promise<{ data: ShowEvent | null; error: any }> {
    try {
      // Mock implementation
      console.log('Updating event', eventId, updates);
      return { data: null, error: { message: 'Update not implemented in mock' } };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Delete an event
  async deleteEvent(eventId: string): Promise<{ error: any }> {
    try {
      // Mock implementation
      console.log('Deleting event', eventId);
      return { error: null };
    } catch (err) {
      return { error: err };
    }
  }

  // Check for time slot conflicts
  async checkAvailability(startTime: Date, endTime: Date, excludeEventId?: string): Promise<{ data: TimeSlot; error: any }> {
    try {
      const { data: events, error } = await this.getEvents({
        startDate: new Date(startTime.getTime() - 24 * 60 * 60 * 1000), // 1 day before
        endDate: new Date(endTime.getTime() + 24 * 60 * 60 * 1000), // 1 day after
      });

      if (error) {
        return { data: { start: startTime, end: endTime, isAvailable: false }, error };
      }

      // Check for conflicts
      const conflicts = events
        .filter(event => event.id !== excludeEventId)
        .filter(event => {
          return (startTime < event.endTime && endTime > event.startTime);
        });

      const timeSlot: TimeSlot = {
        start: startTime,
        end: endTime,
        isAvailable: conflicts.length === 0,
        conflictsWith: conflicts.map(c => c.id),
        suggestedAlternatives: conflicts.length > 0 ? this.generateAlternativeTimes(startTime, endTime, events) : undefined,
      };

      return { data: timeSlot, error: null };
    } catch (err) {
      return { 
        data: { start: startTime, end: endTime, isAvailable: false }, 
        error: err 
      };
    }
  }

  // Get venues
  async getVenues(): Promise<{ data: Venue[]; error: any }> {
    try {
      // Mock venues data
      const mockVenues: Venue[] = [
        {
          id: 'venue-1',
          name: 'Grand Ballroom Hotel',
          address: '123 Main St',
          city: 'Los Angeles',
          state: 'CA',
          zipCode: '90210',
          capacity: 300,
          contactName: 'Sarah Johnson',
          contactPhone: '(555) 123-4567',
          contactEmail: 'events@grandballroom.com',
          amenities: ['parking', 'catering', 'av_equipment', 'stage'],
          hourlyRate: 200,
          isActive: true,
          createdAt: new Date('2024-01-15'),
          updatedAt: new Date('2025-10-01'),
        },
        {
          id: 'venue-2',
          name: 'Studio Space Downtown',
          address: '789 Arts District',
          city: 'Los Angeles',
          state: 'CA',
          zipCode: '90013',
          capacity: 50,
          contactName: 'Mike Rodriguez',
          contactPhone: '(555) 987-6543',
          contactEmail: 'booking@studiospace.com',
          amenities: ['mirrors', 'sound_system', 'parking'],
          hourlyRate: 75,
          isActive: true,
          createdAt: new Date('2024-03-20'),
          updatedAt: new Date('2025-09-15'),
        },
        {
          id: 'venue-3',
          name: 'Community Center Hall',
          address: '456 Oak Avenue',
          city: 'Beverly Hills',
          state: 'CA',
          zipCode: '90211',
          capacity: 150,
          contactName: 'Lisa Chen',
          contactPhone: '(555) 456-7890',
          contactEmail: 'hall@communitycenter.org',
          amenities: ['kitchen', 'parking', 'wheelchair_accessible'],
          hourlyRate: 100,
          isActive: true,
          createdAt: new Date('2024-02-10'),
          updatedAt: new Date('2025-08-22'),
        }
      ];

      return { data: mockVenues, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Private helper method to generate alternative time suggestions
  private generateAlternativeTimes(originalStart: Date, originalEnd: Date, existingEvents: ShowEvent[]): Date[] {
    const duration = originalEnd.getTime() - originalStart.getTime();
    const alternatives: Date[] = [];
    
    // Try same day, different hours
    const sameDay = new Date(originalStart);
    for (let hour = 9; hour <= 20; hour++) {
      const altStart = new Date(sameDay);
      altStart.setHours(hour, 0, 0, 0);
      const altEnd = new Date(altStart.getTime() + duration);
      
      const hasConflict = existingEvents.some(event => 
        altStart < event.endTime && altEnd > event.startTime
      );
      
      if (!hasConflict && alternatives.length < 3) {
        alternatives.push(altStart);
      }
    }
    
    return alternatives;
  }
}

export const calendarService = new CalendarService();