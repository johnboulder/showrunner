import { jest } from '@jest/globals';
import { calendarService, type ShowEvent, type CreateShowEvent } from '../calendar-service';

// Helper to build a Date at a specific local time
const makeDate = (yyyy: number, mm: number, dd: number, hh = 0, mi = 0, ss = 0) => new Date(yyyy, mm - 1, dd, hh, mi, ss, 0);

describe('CalendarService', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('getEvents', () => {
    it('returns mock events by default', async () => {
      const { data, error } = await calendarService.getEvents();
      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(3);
      // Basic shape checks
      const e = data[0];
      expect(e).toHaveProperty('id');
      expect(e).toHaveProperty('title');
      expect(e).toHaveProperty('startTime');
      expect(e).toHaveProperty('endTime');
      expect(e).toHaveProperty('status');
      expect(e).toHaveProperty('eventType');
    });

    it('filters by startDate', async () => {
      const startDate = new Date('2025-10-15T00:00:00');
      const { data } = await calendarService.getEvents({ startDate });
      const ids = data.map(e => e.id).sort();
      expect(ids).toEqual(expect.arrayContaining(['1', '2']));
      expect(ids).not.toContain('3');
    });

    it('filters by endDate', async () => {
      const endDate = new Date('2025-10-15T22:00:00');
      const { data } = await calendarService.getEvents({ endDate });
      const ids = data.map(e => e.id).sort();
      expect(ids).toEqual(expect.arrayContaining(['1', '3']));
      expect(ids).not.toContain('2');
    });

    it('filters by eventTypes', async () => {
      const { data } = await calendarService.getEvents({ eventTypes: ['rehearsal'] });
      expect(data).toHaveLength(1);
      expect(data[0].eventType).toBe('rehearsal');
      expect(data[0].id).toBe('3');
    });

    it('filters by statuses', async () => {
      const { data } = await calendarService.getEvents({ statuses: ['confirmed'] });
      // All mock events are confirmed
      expect(data.length).toBeGreaterThanOrEqual(3);
      expect(data.every(e => e.status === 'confirmed')).toBe(true);
    });

    it('filters by performerIds', async () => {
      const { data } = await calendarService.getEvents({ performerIds: ['performer-2'] });
      const ids = data.map(e => e.id).sort();
      expect(ids).toEqual(['1', '3']);
    });

    it('filters by tags', async () => {
      const { data } = await calendarService.getEvents({ tags: ['private'] });
      expect(data).toHaveLength(1);
      expect(data[0].id).toBe('2');
    });

    it('applies multiple filters together', async () => {
      const startDate = new Date('2025-10-15T00:00:00');
      const { data } = await calendarService.getEvents({ startDate, performerIds: ['performer-2'] });
      const ids = data.map(e => e.id);
      expect(ids).toEqual(['1']); // only the 10/15 event with performer-2
    });
  });

  describe('createEvent', () => {
    it('creates an event with defaults and provided data', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2025-01-01T12:00:00Z'));
      const start = new Date('2025-02-10T10:00:00Z');
      const end = new Date('2025-02-10T11:30:00Z');

      const input: CreateShowEvent = {
        title: 'Team Meeting',
        description: 'Quarterly planning',
        startTime: start,
        endTime: end,
        venueId: 'venue-42',
        performerIds: ['p1', 'p2'],
        eventType: 'meeting',
        ticketPrice: 0,
        maxCapacity: 10,
        tags: ['internal'],
        notes: 'Bring reports'
      };

      const { data, error } = await calendarService.createEvent(input);
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.id).toMatch(/^event-\d+$/);
      expect(data!.title).toBe('Team Meeting');
      expect(data!.description).toBe('Quarterly planning');
      expect(data!.startTime).toEqual(start);
      expect(data!.endTime).toEqual(end);
      expect(data!.venueId).toBe('venue-42');
      expect(data!.performerIds).toEqual(['p1', 'p2']);
      expect(data!.performers).toEqual([]);
      expect(data!.producerId).toBe('current-user');
      expect(data!.status).toBe('draft');
      expect(data!.eventType).toBe('meeting');
      expect(data!.ticketPrice).toBe(0);
      expect(data!.maxCapacity).toBe(10);
      expect(data!.tags).toEqual(['internal']);
      expect(data!.notes).toBe('Bring reports');
      expect(data!.createdAt).toEqual(new Date('2025-01-01T12:00:00Z'));
      expect(data!.updatedAt).toEqual(new Date('2025-01-01T12:00:00Z'));
    });

    it('fills defaults when optional fields are omitted', async () => {
      const start = new Date('2025-02-10T10:00:00Z');
      const end = new Date('2025-02-10T11:00:00Z');

      const input: CreateShowEvent = {
        title: 'Defaulted Event',
        startTime: start,
        endTime: end
      };

      const { data, error } = await calendarService.createEvent(input);
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.eventType).toBe('show');
      expect(data!.performerIds).toEqual([]);
      expect(data!.performers).toEqual([]);
      expect(data!.tags).toEqual([]);
      expect(data!.notes).toBeUndefined();
    });
  });

  describe('updateEvent', () => {
    it('returns not implemented error and logs update attempt', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const result = await calendarService.updateEvent('event-123', { title: 'New Title' });
      expect(spy).toHaveBeenCalledWith('Updating event', 'event-123', { title: 'New Title' });
      expect(result).toEqual({ data: null, error: { message: 'Update not implemented in mock' } });
    });
  });

  describe('deleteEvent', () => {
    it('returns success and logs deletion attempt', async () => {
      const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const result = await calendarService.deleteEvent('event-123');
      expect(spy).toHaveBeenCalledWith('Deleting event', 'event-123');
      expect(result).toEqual({ error: null });
    });
  });

  describe('checkAvailability', () => {
    const day = makeDate(2025, 5, 1); // May 1, 2025 local
    const mkEvt = (id: string, startH: number, startM: number, endH: number, endM: number): ShowEvent => ({
      id,
      title: id,
      startTime: new Date(day.getFullYear(), day.getMonth(), day.getDate(), startH, startM, 0, 0),
      endTime: new Date(day.getFullYear(), day.getMonth(), day.getDate(), endH, endM, 0, 0),
      performerIds: [],
      producerId: 'u',
      status: 'confirmed',
      eventType: 'show',
      tags: [],
      createdAt: day,
      updatedAt: day,
    });

    it('marks slot available when no overlaps', async () => {
      const events = [mkEvt('a', 10, 0, 11, 0), mkEvt('b', 14, 0, 15, 0)];
      jest.spyOn(calendarService as any, 'getEvents').mockResolvedValue({ data: events, error: null });

      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 11, 30);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 30);
      const { data, error } = await calendarService.checkAvailability(start, end);

      expect(error).toBeNull();
      expect(data.isAvailable).toBe(true);
      expect(data.conflictsWith).toEqual([]);
      expect(data.suggestedAlternatives).toBeUndefined();
    });

    it('marks slot unavailable when overlaps, with suggestions', async () => {
      const events = [mkEvt('a', 10, 0, 11, 0), mkEvt('b', 14, 0, 15, 0)];
      jest.spyOn(calendarService as any, 'getEvents').mockResolvedValue({ data: events, error: null });

      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 30);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 11, 30);
      const { data, error } = await calendarService.checkAvailability(start, end);

      expect(error).toBeNull();
      expect(data.isAvailable).toBe(false);
      expect(data.conflictsWith).toEqual(['a']);
      expect(Array.isArray(data.suggestedAlternatives)).toBe(true);
      expect((data.suggestedAlternatives || []).length).toBeGreaterThan(0);
      expect((data.suggestedAlternatives || []).length).toBeLessThanOrEqual(3);

      // Verify suggested slots do not conflict
      const duration = end.getTime() - start.getTime();
      for (const altStart of data.suggestedAlternatives!) {
        const altEnd = new Date(altStart.getTime() + duration);
        const conflict = events.some(e => altStart < e.endTime && altEnd > e.startTime);
        expect(conflict).toBe(false);
      }
    });

    it('ignores conflicts when excludeEventId matches', async () => {
      const events = [mkEvt('evtA', 10, 0, 11, 0)];
      jest.spyOn(calendarService as any, 'getEvents').mockResolvedValue({ data: events, error: null });

      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 0);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 11, 0);
      const { data } = await calendarService.checkAvailability(start, end, 'evtA');

      expect(data.isAvailable).toBe(true);
      expect(data.conflictsWith).toEqual([]);
    });

    it('propagates errors from getEvents and marks unavailable', async () => {
      jest.spyOn(calendarService as any, 'getEvents').mockResolvedValue({ data: [], error: { message: 'DB down' } });
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 0);
      const { data, error } = await calendarService.checkAvailability(start, end);

      expect(error).toEqual({ message: 'DB down' });
      expect(data.isAvailable).toBe(false);
    });
  });

  describe('getVenues', () => {
    it('returns mock venue list', async () => {
      const { data, error } = await calendarService.getVenues();
      expect(error).toBeNull();
      expect(data).toHaveLength(3);
      const names = data.map(v => v.name);
      expect(names).toContain('Grand Ballroom Hotel');
    });
  });
});

