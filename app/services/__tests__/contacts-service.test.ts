import { jest } from '@jest/globals';
import { contactsService, type CreateContact } from '../contacts-service';

// Freeze time for deterministic assertions where needed
const FIXED_NOW = new Date('2025-10-19T12:00:00Z');

describe('contactsService', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  describe('getContacts', () => {
    it('returns all contacts by default', async () => {
      const { data, error } = await contactsService.getContacts();
      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
      expect(data).toHaveLength(5);
      const names = data.map(c => c.name).sort();
      expect(names).toEqual([
        'Amanda Wilson',
        'David Smith',
        'Lisa Chen',
        'Michael Rodriguez',
        'Sarah Johnson',
      ]);
    });

    it('filters by query across name, email, company, and tags', async () => {
      // name
      let res = await contactsService.getContacts({ query: 'sarah' });
      expect(res.data.map(c => c.name)).toEqual(['Sarah Johnson']);

      // email
      res = await contactsService.getContacts({ query: 'techcorp' });
      expect(res.data.map(c => c.name)).toEqual(['Michael Rodriguez']);

      // company
      res = await contactsService.getContacts({ query: 'grand ballroom' });
      expect(res.data.map(c => c.name)).toEqual(['Sarah Johnson']);

      // tag
      res = await contactsService.getContacts({ query: 'corporate' });
      const names = res.data.map(c => c.name).sort();
      expect(names).toEqual(['Michael Rodriguez', 'Sarah Johnson']);
    });

    it('filters by categories', async () => {
      const { data } = await contactsService.getContacts({ categories: ['client'] });
      expect(data.map(c => c.name).sort()).toEqual(['David Smith', 'Michael Rodriguez']);
    });

    it('filters by relationshipTypes', async () => {
      const { data } = await contactsService.getContacts({ relationshipTypes: ['vendor'] });
      expect(data).toHaveLength(1);
      expect(data[0].name).toBe('Lisa Chen');
    });

    it('filters by businessValues', async () => {
      const { data } = await contactsService.getContacts({ businessValues: ['high'] });
      const names = data.map(c => c.name).sort();
      expect(names).toEqual(['Michael Rodriguez', 'Sarah Johnson']);
    });

    it('filters by isActive', async () => {
      // All mock contacts are active; false should return empty
      const { data } = await contactsService.getContacts({ isActive: false });
      expect(data).toHaveLength(0);
    });

    it('filters by tags (intersection)', async () => {
      const { data } = await contactsService.getContacts({ tags: ['corporate'] });
      const names = data.map(c => c.name).sort();
      expect(names).toEqual(['Michael Rodriguez', 'Sarah Johnson']);
    });

    it('filters by city (contains)', async () => {
      const { data } = await contactsService.getContacts({ city: 'los angeles' });
      const names = data.map(c => c.name).sort();
      expect(names).toEqual(['Lisa Chen', 'Sarah Johnson']);
    });

    it('filters by state (exact case-insensitive)', async () => {
      const { data } = await contactsService.getContacts({ state: 'ca' });
      const names = data.map(c => c.name).sort();
      expect(names).toEqual(['David Smith', 'Lisa Chen', 'Michael Rodriguez', 'Sarah Johnson']);
    });

    it('applies multiple filters together', async () => {
      const { data } = await contactsService.getContacts({ categories: ['client'], tags: ['corporate'] });
      expect(data).toHaveLength(1);
      expect(data[0].name).toBe('Michael Rodriguez');
    });
  });

  describe('createContact', () => {
    it('creates a contact with defaults when optional fields omitted', async () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);
      const input: CreateContact = {
        name: 'New Person',
        category: 'other',
      };
      const { data, error } = await contactsService.createContact(input);
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.id).toMatch(/^contact-\d+$/);
      expect(data!.name).toBe('New Person');
      expect(data!.category).toBe('other');
      expect(data!.tags).toEqual([]);
      expect(data!.preferredContactMethod).toBe('email');
      expect(data!.relationshipType).toBe('other');
      expect(data!.isActive).toBe(true);
      expect(data!.createdAt).toEqual(FIXED_NOW);
      expect(data!.updatedAt).toEqual(FIXED_NOW);
    });

    it('respects provided optional fields', async () => {
      const input: CreateContact = {
        name: 'Full Person',
        email: 'full@example.com',
        phone: '555-5555',
        company: 'ACME',
        jobTitle: 'Boss',
        category: 'client',
        tags: ['vip'],
        notes: 'Important',
        address: { city: 'Austin', state: 'TX' },
        socialLinks: { linkedin: 'me' },
        preferredContactMethod: 'phone',
        relationshipType: 'client',
        businessValue: 'high',
      };
      const { data } = await contactsService.createContact(input);
      expect(data!.email).toBe('full@example.com');
      expect(data!.phone).toBe('555-5555');
      expect(data!.company).toBe('ACME');
      expect(data!.jobTitle).toBe('Boss');
      expect(data!.tags).toEqual(['vip']);
      expect(data!.notes).toBe('Important');
      expect(data!.address).toEqual({ city: 'Austin', state: 'TX' });
      expect(data!.socialLinks).toEqual({ linkedin: 'me' });
      expect(data!.preferredContactMethod).toBe('phone');
      expect(data!.relationshipType).toBe('client');
    });
  });

  describe('updateContact', () => {
    it('logs and returns not implemented error', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const { data, error } = await contactsService.updateContact('contact-1', { name: 'Updated' });
      expect(spy).toHaveBeenCalledWith('Updating contact', 'contact-1', { name: 'Updated' });
      expect(data).toBeNull();
      expect(error).toEqual({ message: 'Update not implemented in mock' });
    });
  });

  describe('deleteContact', () => {
    it('logs and returns success', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const { error } = await contactsService.deleteContact('contact-1');
      expect(spy).toHaveBeenCalledWith('Deleting contact', 'contact-1');
      expect(error).toBeNull();
    });
  });

  describe('getCommunicationHistory', () => {
    it('returns mock history for contact and preserves ids/types', async () => {
      const { data, error } = await contactsService.getCommunicationHistory('abc');
      expect(error).toBeNull();
      expect(data).toHaveLength(3);
      expect(data.every(e => e.contactId === 'abc')).toBe(true);
      expect(data.map(e => e.type)).toEqual(['email', 'call', 'meeting']);
      // second entry has a followUpDate
      expect(data[1].followUpDate).toBeInstanceOf(Date);
    });
  });

  describe('addCommunication', () => {
    it('adds metadata and returns created communication entry', async () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);
      const entry = {
        contactId: 'x',
        type: 'note' as const,
        subject: 'Quick Note',
        content: 'Remember to send proposal',
        direction: 'outgoing' as const,
        timestamp: new Date('2025-10-18T10:00:00Z'),
      };
      const { data, error } = await contactsService.addCommunication(entry);
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.id).toMatch(/^comm-\d+$/);
      expect(data!.createdBy).toBe('current-user');
      expect(data!.createdAt).toEqual(FIXED_NOW);
      expect(data!.contactId).toBe('x');
      expect(data!.type).toBe('note');
      expect(data!.subject).toBe('Quick Note');
      expect(data!.content).toBe('Remember to send proposal');
      expect(data!.direction).toBe('outgoing');
      expect(data!.timestamp).toEqual(new Date('2025-10-18T10:00:00Z'));
    });
  });

  describe('getContactStats', () => {
    it('computes stats from mock data', async () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);
      const { data, error } = await contactsService.getContactStats();
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.totalContacts).toBe(5);
      expect(data!.activeContacts).toBe(5);
      expect(data!.byCategory).toMatchObject({
        venue_manager: 1,
        client: 2,
        vendor: 1,
        media: 1,
      });
      expect(data!.byRelationshipType).toMatchObject({
        venue: 1,
        client: 2,
        vendor: 1,
        other: 1,
      });

      // recentlyAdded should be newest by createdAt first
      const recentIds = data!.recentlyAdded.map(c => c.id);
      expect(recentIds).toEqual(['3', '5', '1', '4', '2']);

      // needsFollowUp: lastContactDate older than 30 days relative to FIXED_NOW
      const followIds = data!.needsFollowUp.map(c => c.id);
      expect(followIds).toEqual(['5', '4']);

      // topTags: corporate has count 2 and is first; length capped at 10
      expect(data!.topTags[0]).toEqual({ tag: 'corporate', count: 2 });
      expect(data!.topTags.length).toBe(10);
    });

    it('propagates error from getContacts', async () => {
      const spy = jest.spyOn(contactsService as any, 'getContacts').mockResolvedValue({ data: [], error: { message: 'boom' } });
      const { data, error } = await contactsService.getContactStats();
      expect(spy).toHaveBeenCalled();
      expect(data).toBeNull();
      expect(error).toEqual({ message: 'boom' });
    });
  });

  describe('getAvailableTags', () => {
    it('returns unique sorted tag list', async () => {
      const { data, error } = await contactsService.getAvailableTags();
      expect(error).toBeNull();
      expect(data.length).toBe(15);
      expect(data[0]).toBe('annual_events');
      expect(data).toEqual([
        'annual_events',
        'birthday',
        'children',
        'corporate',
        'entertainment',
        'events',
        'large_events',
        'local_news',
        'photography',
        'preferred',
        'press',
        'private_parties',
        'reliable',
        'tech',
        'video',
      ]);
    });
  });

  describe('bulk operations', () => {
    it('bulkUpdateContacts logs and returns success', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const res = await contactsService.bulkUpdateContacts(['1', '2'], { tags: ['vip'] });
      expect(spy).toHaveBeenCalledWith('Bulk updating contacts', ['1', '2'], { tags: ['vip'] });
      expect(res).toEqual({ error: null });
    });

    it('bulkDeleteContacts logs and returns success', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const res = await contactsService.bulkDeleteContacts(['3']);
      expect(spy).toHaveBeenCalledWith('Bulk deleting contacts', ['3']);
      expect(res).toEqual({ error: null });
    });
  });
});

