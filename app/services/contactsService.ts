import { supabase } from '../config/supabase';

// Contact Management Types
export interface Contact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  category: ContactCategory;
  tags: string[];
  notes?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  socialLinks?: {
    linkedin?: string;
    instagram?: string;
    twitter?: string;
    website?: string;
  };
  preferredContactMethod: 'email' | 'phone' | 'text' | 'social';
  isActive: boolean;
  lastContactDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  // Relationship tracking
  relationshipType: 'client' | 'vendor' | 'performer' | 'venue' | 'other';
  businessValue?: 'low' | 'medium' | 'high';
  // Communication history
  totalInteractions?: number;
  lastInteractionType?: 'email' | 'call' | 'meeting' | 'event';
}

export type ContactCategory = 
  | 'client'
  | 'venue_manager'
  | 'performer'
  | 'vendor'
  | 'media'
  | 'personal'
  | 'other';

export interface CreateContact {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  category: ContactCategory;
  tags?: string[];
  notes?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  socialLinks?: {
    linkedin?: string;
    instagram?: string;
    twitter?: string;
    website?: string;
  };
  preferredContactMethod?: 'email' | 'phone' | 'text' | 'social';
  relationshipType?: 'client' | 'vendor' | 'performer' | 'venue' | 'other';
  businessValue?: 'low' | 'medium' | 'high';
}

export interface CommunicationEntry {
  id: string;
  contactId: string;
  type: 'email' | 'call' | 'meeting' | 'text' | 'event' | 'note';
  subject?: string;
  content: string;
  direction: 'incoming' | 'outgoing';
  timestamp: Date;
  followUpDate?: Date;
  attachments?: string[];
  createdBy: string;
  createdAt: Date;
}

export interface ContactSearchFilters {
  query?: string;
  categories?: ContactCategory[];
  tags?: string[];
  relationshipTypes?: ('client' | 'vendor' | 'performer' | 'venue' | 'other')[];
  businessValues?: ('low' | 'medium' | 'high')[];
  isActive?: boolean;
  lastContactedBefore?: Date;
  lastContactedAfter?: Date;
  city?: string;
  state?: string;
  hasEmail?: boolean;
  hasPhone?: boolean;
}

export interface ContactStats {
  totalContacts: number;
  activeContacts: number;
  byCategory: Record<ContactCategory, number>;
  byRelationshipType: Record<string, number>;
  recentlyAdded: Contact[];
  needsFollowUp: Contact[];
  topTags: { tag: string; count: number }[];
}

class ContactsService {
  // Get all contacts with filtering
  async getContacts(filters: ContactSearchFilters = {}): Promise<{ data: Contact[]; error: any }> {
    try {
      // Mock data for now since we don't have the database set up
      const mockContacts: Contact[] = [
        {
          id: '1',
          name: 'Sarah Johnson',
          email: 'sarah@grandballroom.com',
          phone: '(555) 123-4567',
          company: 'Grand Ballroom Hotel',
          jobTitle: 'Event Manager',
          category: 'venue_manager',
          tags: ['corporate', 'preferred', 'large_events'],
          notes: 'Handles all corporate bookings. Very professional and easy to work with.',
          address: {
            street: '123 Main St',
            city: 'Los Angeles',
            state: 'CA',
            zipCode: '90210',
            country: 'USA'
          },
          socialLinks: {
            linkedin: 'sarah-johnson-events',
            website: 'https://grandballroom.com'
          },
          preferredContactMethod: 'email',
          isActive: true,
          lastContactDate: new Date('2025-10-08'),
          relationshipType: 'venue',
          businessValue: 'high',
          totalInteractions: 15,
          lastInteractionType: 'email',
          createdAt: new Date('2024-06-15'),
          updatedAt: new Date('2025-10-08')
        },
        {
          id: '2',
          name: 'Michael Rodriguez',
          email: 'mike@techcorp.com',
          phone: '(555) 987-6543',
          company: 'TechCorp Industries',
          jobTitle: 'HR Director',
          category: 'client',
          tags: ['corporate', 'annual_events', 'tech'],
          notes: 'Books annual holiday party and quarterly team building events. Budget approval up to $5000.',
          address: {
            street: '456 Tech Blvd',
            city: 'San Francisco',
            state: 'CA',
            zipCode: '94105',
            country: 'USA'
          },
          socialLinks: {
            linkedin: 'michael-rodriguez-hr'
          },
          preferredContactMethod: 'phone',
          isActive: true,
          lastContactDate: new Date('2025-09-25'),
          relationshipType: 'client',
          businessValue: 'high',
          totalInteractions: 8,
          lastInteractionType: 'call',
          createdAt: new Date('2024-03-22'),
          updatedAt: new Date('2025-09-25')
        },
        {
          id: '3',
          name: 'Lisa Chen',
          email: 'lisa@creativestudio.com',
          phone: '(555) 456-7890',
          company: 'Creative Studio LLC',
          jobTitle: 'Producer',
          category: 'vendor',
          tags: ['video', 'photography', 'events', 'reliable'],
          notes: 'Provides video and photography services for events. Great quality work and reasonable rates.',
          address: {
            city: 'Los Angeles',
            state: 'CA'
          },
          socialLinks: {
            instagram: '@creativestudiola',
            website: 'https://creativestudio.com'
          },
          preferredContactMethod: 'text',
          isActive: true,
          lastContactDate: new Date('2025-10-01'),
          relationshipType: 'vendor',
          businessValue: 'medium',
          totalInteractions: 12,
          lastInteractionType: 'meeting',
          createdAt: new Date('2024-08-10'),
          updatedAt: new Date('2025-10-01')
        },
        {
          id: '4',
          name: 'David Smith',
          email: 'david.smith@email.com',
          phone: '(555) 234-5678',
          company: 'Smith Family',
          category: 'client',
          tags: ['private_parties', 'birthday', 'children'],
          notes: 'Regular client for children\'s birthday parties. Has twins who have parties every year.',
          address: {
            street: '789 Oak Ave',
            city: 'Beverly Hills',
            state: 'CA',
            zipCode: '90211'
          },
          preferredContactMethod: 'email',
          isActive: true,
          lastContactDate: new Date('2025-09-15'),
          relationshipType: 'client',
          businessValue: 'medium',
          totalInteractions: 6,
          lastInteractionType: 'event',
          createdAt: new Date('2024-05-18'),
          updatedAt: new Date('2025-09-15')
        },
        {
          id: '5',
          name: 'Amanda Wilson',
          email: 'amanda@mediaoutlet.com',
          phone: '(555) 345-6789',
          company: 'Local Media Outlet',
          jobTitle: 'Entertainment Reporter',
          category: 'media',
          tags: ['press', 'entertainment', 'local_news'],
          notes: 'Covers local entertainment events. Good relationship for getting press coverage.',
          preferredContactMethod: 'email',
          isActive: true,
          lastContactDate: new Date('2025-08-20'),
          relationshipType: 'other',
          businessValue: 'low',
          totalInteractions: 4,
          lastInteractionType: 'email',
          createdAt: new Date('2024-07-03'),
          updatedAt: new Date('2025-08-20')
        }
      ];

      // Apply filters
      let filteredContacts = mockContacts;

      if (filters.query) {
        const query = filters.query.toLowerCase();
        filteredContacts = filteredContacts.filter(contact =>
          contact.name.toLowerCase().includes(query) ||
          contact.email?.toLowerCase().includes(query) ||
          contact.company?.toLowerCase().includes(query) ||
          contact.tags.some(tag => tag.toLowerCase().includes(query))
        );
      }

      if (filters.categories && filters.categories.length > 0) {
        filteredContacts = filteredContacts.filter(contact =>
          filters.categories!.includes(contact.category)
        );
      }

      if (filters.relationshipTypes && filters.relationshipTypes.length > 0) {
        filteredContacts = filteredContacts.filter(contact =>
          filters.relationshipTypes!.includes(contact.relationshipType)
        );
      }

      if (filters.businessValues && filters.businessValues.length > 0) {
        filteredContacts = filteredContacts.filter(contact =>
          contact.businessValue && filters.businessValues!.includes(contact.businessValue)
        );
      }

      if (filters.isActive !== undefined) {
        filteredContacts = filteredContacts.filter(contact =>
          contact.isActive === filters.isActive
        );
      }

      if (filters.tags && filters.tags.length > 0) {
        filteredContacts = filteredContacts.filter(contact =>
          contact.tags.some(tag => filters.tags!.includes(tag))
        );
      }

      if (filters.city) {
        filteredContacts = filteredContacts.filter(contact =>
          contact.address?.city?.toLowerCase().includes(filters.city!.toLowerCase())
        );
      }

      if (filters.state) {
        filteredContacts = filteredContacts.filter(contact =>
          contact.address?.state?.toLowerCase() === filters.state!.toLowerCase()
        );
      }

      return { data: filteredContacts, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Create a new contact
  async createContact(contactData: CreateContact): Promise<{ data: Contact | null; error: any }> {
    try {
      const newContact: Contact = {
        id: `contact-${Date.now()}`,
        ...contactData,
        tags: contactData.tags || [],
        preferredContactMethod: contactData.preferredContactMethod || 'email',
        relationshipType: contactData.relationshipType || 'other',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      return { data: newContact, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Update an existing contact
  async updateContact(contactId: string, updates: Partial<CreateContact>): Promise<{ data: Contact | null; error: any }> {
    try {
      // Mock implementation
      console.log('Updating contact', contactId, updates);
      return { data: null, error: { message: 'Update not implemented in mock' } };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Delete a contact
  async deleteContact(contactId: string): Promise<{ error: any }> {
    try {
      // Mock implementation
      console.log('Deleting contact', contactId);
      return { error: null };
    } catch (err) {
      return { error: err };
    }
  }

  // Get communication history for a contact
  async getCommunicationHistory(contactId: string): Promise<{ data: CommunicationEntry[]; error: any }> {
    try {
      // Mock communication history
      const mockHistory: CommunicationEntry[] = [
        {
          id: '1',
          contactId,
          type: 'email',
          subject: 'Holiday Party Booking Confirmation',
          content: 'Thanks for confirming the December 15th holiday party booking. Looking forward to working with you!',
          direction: 'outgoing',
          timestamp: new Date('2025-10-08T10:30:00'),
          createdBy: 'current-user',
          createdAt: new Date('2025-10-08T10:30:00')
        },
        {
          id: '2',
          contactId,
          type: 'call',
          content: 'Discussed venue requirements and timing for upcoming corporate event. Agreed on 3-hour setup time.',
          direction: 'incoming',
          timestamp: new Date('2025-10-01T14:15:00'),
          followUpDate: new Date('2025-10-15T09:00:00'),
          createdBy: 'current-user',
          createdAt: new Date('2025-10-01T14:15:00')
        },
        {
          id: '3',
          contactId,
          type: 'meeting',
          subject: 'Site Visit - Grand Ballroom',
          content: 'Met on-site to review layout and technical requirements. Everything looks good for the event.',
          direction: 'outgoing',
          timestamp: new Date('2025-09-28T11:00:00'),
          createdBy: 'current-user',
          createdAt: new Date('2025-09-28T11:00:00')
        }
      ];

      return { data: mockHistory, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Add a communication entry
  async addCommunication(entry: Omit<CommunicationEntry, 'id' | 'createdBy' | 'createdAt'>): Promise<{ data: CommunicationEntry | null; error: any }> {
    try {
      const newEntry: CommunicationEntry = {
        ...entry,
        id: `comm-${Date.now()}`,
        createdBy: 'current-user', // Would get from auth context
        createdAt: new Date()
      };

      return { data: newEntry, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Get contact statistics
  async getContactStats(): Promise<{ data: ContactStats | null; error: any }> {
    try {
      const { data: contacts, error } = await this.getContacts();
      
      if (error) {
        return { data: null, error };
      }

      const stats: ContactStats = {
        totalContacts: contacts.length,
        activeContacts: contacts.filter(c => c.isActive).length,
        byCategory: contacts.reduce((acc, contact) => {
          acc[contact.category] = (acc[contact.category] || 0) + 1;
          return acc;
        }, {} as Record<ContactCategory, number>),
        byRelationshipType: contacts.reduce((acc, contact) => {
          acc[contact.relationshipType] = (acc[contact.relationshipType] || 0) + 1;
          return acc;
        }, {} as Record<string, number>),
        recentlyAdded: contacts
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, 5),
        needsFollowUp: contacts
          .filter(c => c.lastContactDate && 
                      (new Date().getTime() - c.lastContactDate.getTime()) > 30 * 24 * 60 * 60 * 1000)
          .slice(0, 5),
        topTags: this.getTopTags(contacts)
      };

      return { data: stats, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Get available tags
  async getAvailableTags(): Promise<{ data: string[]; error: any }> {
    try {
      const { data: contacts } = await this.getContacts();
      const allTags = contacts.flatMap(c => c.tags);
      const uniqueTags = [...new Set(allTags)].sort();
      
      return { data: uniqueTags, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Bulk operations
  async bulkUpdateContacts(contactIds: string[], updates: Partial<CreateContact>): Promise<{ error: any }> {
    try {
      // Mock implementation
      console.log('Bulk updating contacts', contactIds, updates);
      return { error: null };
    } catch (err) {
      return { error: err };
    }
  }

  async bulkDeleteContacts(contactIds: string[]): Promise<{ error: any }> {
    try {
      // Mock implementation
      console.log('Bulk deleting contacts', contactIds);
      return { error: null };
    } catch (err) {
      return { error: err };
    }
  }

  // Private helper methods
  private getTopTags(contacts: Contact[]): { tag: string; count: number }[] {
    const tagCounts = contacts
      .flatMap(c => c.tags)
      .reduce((acc, tag) => {
        acc[tag] = (acc[tag] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

    return Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }
}

export const contactsService = new ContactsService();