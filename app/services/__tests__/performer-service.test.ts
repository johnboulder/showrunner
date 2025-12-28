// filepath: c:\Users\stock\IdeaProjects\showrunner\app\services\__tests__\performerService.test.ts
import { jest } from '@jest/globals';

// Build a configurable query builder mock to simulate Supabase chains
function makeQueryBuilder() {
  // Default resolved payload for await on builder (used by searchPerformers)
  let awaitPayload: any = { data: [], error: null, count: 0 };

  // Stable delete result with overridable eq
  const deleteResult = {
    eq: (jest.fn() as any).mockResolvedValue({ data: null, error: null })
  };

  const builder: any = {
    // chainable methods
    select: jest.fn().mockReturnThis(),
    overlaps: jest.fn().mockReturnThis(),
    in: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    range: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),

    // single() should be awaited and return a promise with {data,error}
    single: jest.fn(),

    // mutations return chainable builder as well
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn(() => deleteResult),

    // Allow tests to set what await on the builder returns
    __setAwaitPayload(payload: any) {
      awaitPayload = payload;
    },

    // Make the builder thenable so `await query` works
    then(onFulfilled: any, onRejected?: any) {
      try {
        return Promise.resolve(onFulfilled(awaitPayload));
      } catch (err) {
        if (onRejected) return Promise.resolve(onRejected(err));
        return Promise.reject(err);
      }
    },

    // Expose internals for tests to tweak delete behavior
    __deleteResult: deleteResult,
  };

  return builder;
}

// Create a mock supabase client with overridable from()
const mockSupabase: any = {
  from: jest.fn(),
};

// Import the service class and types
import { PerformerService, type PerformerSearchCriteria } from '../performer-service';

// Sample DB row factory
const mkDbRow = (overrides: Partial<any> = {}) => ({
  id: 'pf-1',
  user_id: 'user-1',
  stage_name: 'The Juggler',
  bio: 'Performer bio',
  specialties: ['juggling', 'acrobatics'],
  experience_level: 'professional',
  hourly_rate: 150,
  currency: 'USD',
  availability_status: 'available',
  profile_image_url: 'http://img',
  contact_phone: '555-1000',
  contact_email: 'juggler@example.com',
  location_city: 'Austin',
  location_state: 'TX',
  location_country: 'USA',
  social_links: { instagram: 'ig/thejuggler' },
  created_at: '2025-01-01T10:00:00.000Z',
  updated_at: '2025-01-02T10:00:00.000Z',
  ...overrides,
});

// Helpers
const FIXED_NOW = new Date('2025-10-19T12:00:00Z');

describe('performerService', () => {
  let builder: any;
  let service: PerformerService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
    builder = makeQueryBuilder();
    mockSupabase.from.mockReturnValue(builder);
    service = new PerformerService(mockSupabase);
  });

  describe('getPerformerProfile', () => {
    it('returns transformed profile when found', async () => {
      builder.select.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: mkDbRow(), error: null });

      const { data, error } = await service.getPerformerProfile('user-1');
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.id).toBe('pf-1');
      expect(data!.userId).toBe('user-1');
      expect(data!.stageName).toBe('The Juggler');
      expect(data!.specialties).toEqual(['juggling', 'acrobatics']);
      expect(data!.experienceLevel).toBe('professional');
      expect(data!.hourlyRate).toBe(150);
      expect(data!.currency).toBe('USD');
      expect(data!.availabilityStatus).toBe('available');
      expect(data!.location).toEqual({ city: 'Austin', state: 'TX', country: 'USA' });
      expect(data!.socialLinks).toEqual({ instagram: 'ig/thejuggler' });
      expect(data!.createdAt).toEqual(new Date('2025-01-01T10:00:00.000Z'));
      expect(data!.updatedAt).toEqual(new Date('2025-01-02T10:00:00.000Z'));

      expect(mockSupabase.from).toHaveBeenCalledWith('performer_profiles');
      expect(builder.select).toHaveBeenCalledWith('*');
      expect(builder.eq).toHaveBeenCalledWith('user_id', 'user-1');
      expect(builder.single).toHaveBeenCalled();
    });

    it('returns null data when no rows (PGRST116)', async () => {
      builder.select.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });

      const { data, error } = await service.getPerformerProfile('user-x');
      expect(error).toBeNull();
      expect(data).toBeNull();
    });

    it('returns error when Supabase returns error', async () => {
      builder.select.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: null, error: { code: 'DB_ERR', message: 'boom' } });

      const { data, error } = await service.getPerformerProfile('user-x');
      expect(data).toBeNull();
      expect(error).toEqual({ code: 'DB_ERR', message: 'boom' });
    });

    it('catches exceptions and returns error', async () => {
      mockSupabase.from.mockImplementation(() => { throw new Error('explode'); });
      const { data, error } = await service.getPerformerProfile('u');
      expect(data).toBeNull();
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe('explode');
    });
  });

  describe('createPerformerProfile', () => {
    it('inserts mapped fields with defaults and returns transformed profile', async () => {
      const input = {
        stageName: 'New Star',
        bio: 'Bio',
        specialties: ['magic'],
        experienceLevel: 'beginner' as const,
        hourlyRate: 50,
        contactPhone: '555-5555',
        contactEmail: 'star@example.com',
        location: { city: 'LA', state: 'CA' },
        socialLinks: { instagram: 'ig/newstar' },
      };

      const returned = mkDbRow({
        id: 'pf-9',
        user_id: 'u-9',
        stage_name: 'New Star',
        bio: 'Bio',
        specialties: ['magic'],
        experience_level: 'beginner',
        hourly_rate: 50,
        currency: 'USD',
        availability_status: 'available',
        contact_phone: '555-5555',
        contact_email: 'star@example.com',
        location_city: 'LA',
        location_state: 'CA',
        location_country: 'USA',
        social_links: { instagram: 'ig/newstar' },
      });

      builder.insert.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: returned, error: null });

      const { data, error } = await service.createPerformerProfile('u-9', input);

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('performer_profiles');

      // Verify insert mapping
      const insertArgs = builder.insert.mock.calls[0][0];
      expect(insertArgs).toMatchObject({
        user_id: 'u-9',
        stage_name: 'New Star',
        bio: 'Bio',
        specialties: ['magic'],
        experience_level: 'beginner',
        hourly_rate: 50,
        currency: 'USD',
        contact_phone: '555-5555',
        contact_email: 'star@example.com',
        location_city: 'LA',
        location_state: 'CA',
        location_country: 'USA',
        social_links: { instagram: 'ig/newstar' },
        availability_status: 'available',
      });

      // Verify transform back
      expect(data!.id).toBe('pf-9');
      expect(data!.userId).toBe('u-9');
      expect(data!.stageName).toBe('New Star');
      expect(data!.currency).toBe('USD');
      expect(data!.availabilityStatus).toBe('available');
      expect(data!.location.country).toBe('USA');
    });

    it('returns error when insertion fails', async () => {
      builder.insert.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: null, error: { message: 'insert failed' } });

      const { data, error } = await service.createPerformerProfile('u-1', {
        stageName: 'X', specialties: ['acro'], experienceLevel: 'expert'
      });
      expect(data).toBeNull();
      expect(error).toEqual({ message: 'insert failed' });
    });
  });

  describe('updatePerformerProfile', () => {
    it('updates mapped fields with nested objects and returns transformed profile', async () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);

      const updates = {
        stageName: 'Updated Name',
        bio: 'Updated',
        specialties: ['acrobatics'],
        experienceLevel: 'intermediate' as const,
        hourlyRate: 75,
        currency: 'EUR',
        contactPhone: '555-7777',
        contactEmail: 'upd@example.com',
        availabilityStatus: 'busy' as const,
        profileImageUrl: 'http://newimg',
        location: { city: 'Paris' },
        socialLinks: { twitter: 'tw/upd' },
      };

      const updatedRow = mkDbRow({
        stage_name: 'Updated Name',
        bio: 'Updated',
        specialties: ['acrobatics'],
        experience_level: 'intermediate',
        hourly_rate: 75,
        currency: 'EUR',
        availability_status: 'busy',
        profile_image_url: 'http://newimg',
        contact_phone: '555-7777',
        contact_email: 'upd@example.com',
        location_city: 'Paris',
        location_state: 'TX',
        location_country: 'USA',
        social_links: { twitter: 'tw/upd' },
        updated_at: FIXED_NOW.toISOString(),
      });

      builder.update.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: updatedRow, error: null });

      const { data, error } = await service.updatePerformerProfile('user-1', updates);
      expect(error).toBeNull();
      expect(data).not.toBeNull();

      // Assert update mapping
      const updateArgs = builder.update.mock.calls[0][0];
      expect(updateArgs).toMatchObject({
        stage_name: 'Updated Name',
        bio: 'Updated',
        specialties: ['acrobatics'],
        experience_level: 'intermediate',
        hourly_rate: 75,
        currency: 'EUR',
        contact_phone: '555-7777',
        contact_email: 'upd@example.com',
        availability_status: 'busy',
        profile_image_url: 'http://newimg',
        social_links: { twitter: 'tw/upd' },
        location_city: 'Paris',
      });
      expect(typeof updateArgs.updated_at).toBe('string');

      expect(mockSupabase.from).toHaveBeenCalledWith('performer_profiles');
      expect(builder.eq).toHaveBeenCalledWith('user_id', 'user-1');

      // Transform check
      expect(data!.experienceLevel).toBe('intermediate');
      expect(data!.hourlyRate).toBe(75);
      expect(data!.location.city).toBe('Paris');
      expect(data!.updatedAt).toEqual(new Date(FIXED_NOW.toISOString()));
    });

    it('returns error when update fails', async () => {
      builder.update.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: null, error: { message: 'update failed' } });

      const { data, error } = await service.updatePerformerProfile('user-2', { stageName: 'X' });
      expect(data).toBeNull();
      expect(error).toEqual({ message: 'update failed' });
    });
  });

  describe('searchPerformers', () => {
    it('applies default pagination/sort and returns transformed results', async () => {
      const row1 = mkDbRow({ id: 'a', user_id: 'u1' });
      const row2 = mkDbRow({ id: 'b', user_id: 'u2' });
      builder.__setAwaitPayload({ data: [row1, row2], error: null, count: 42 });

      const { data, error } = await service.searchPerformers();
      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(builder.select).toHaveBeenCalledWith('*');
      expect(builder.range).toHaveBeenCalledWith(0, 19);
      // Default sort by created_at desc
      expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });

      expect(data!.performers.map(p => p.id)).toEqual(['a', 'b']);
      expect(data!.pagination).toEqual({ page: 1, limit: 20, totalCount: 42, totalPages: Math.ceil(42/20) });
    });

    it('applies filters and custom sorting', async () => {
      builder.__setAwaitPayload({ data: [mkDbRow({ id: 'x', user_id: 'ux' })], error: null, count: 1 });

      const criteria: PerformerSearchCriteria = {
        specialties: ['magic', 'acro'],
        experienceLevel: ['professional', 'expert'],
        location: { city: 'Austin', state: 'TX' },
        hourlyRate: { min: 50, max: 200 },
        page: 2,
        limit: 10,
        sortBy: 'rating', // maps to created_at
        sortOrder: 'asc',
      };

      const { data, error } = await service.searchPerformers(criteria);
      expect(error).toBeNull();
      expect(data).not.toBeNull();

      expect(builder.overlaps).toHaveBeenCalledWith('specialties', ['magic', 'acro']);
      expect(builder.in).toHaveBeenCalledWith('experience_level', ['professional', 'expert']);
      expect(builder.eq).toHaveBeenCalledWith('location_city', 'Austin');
      expect(builder.eq).toHaveBeenCalledWith('location_state', 'TX');
      expect(builder.gte).toHaveBeenCalledWith('hourly_rate', 50);
      expect(builder.lte).toHaveBeenCalledWith('hourly_rate', 200);
      // page 2, limit 10 => offset 10..19
      expect(builder.range).toHaveBeenCalledWith(10, 19);
      // sortBy rating -> created_at asc
      expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: true });

      expect(data!.performers).toHaveLength(1);
      expect(data!.performers[0].id).toBe('x');
    });

    it('propagates errors', async () => {
      builder.__setAwaitPayload({ data: null, error: { message: 'db error' }, count: 0 });
      const { data, error } = await service.searchPerformers();
      expect(data).toBeNull();
      expect(error).toEqual({ message: 'db error' });
    });
  });

  describe('deletePerformerProfile', () => {
    it('deletes by user_id and returns success', async () => {
      (builder.__deleteResult.eq as any).mockResolvedValueOnce({ data: null, error: null });

      const { error } = await service.deletePerformerProfile('user-99');
      expect(error).toBeNull();
      expect(mockSupabase.from).toHaveBeenCalledWith('performer_profiles');
    });

    it('returns error from delete', async () => {
      (builder.__deleteResult.eq as any).mockResolvedValueOnce({ data: null, error: { message: 'nope' } });

      const { error } = await service.deletePerformerProfile('user-100');
      expect(error).toEqual({ message: 'nope' });
    });

    it('catches exceptions', async () => {
      mockSupabase.from.mockImplementation(() => { throw new Error('boom'); });
      const { error } = await service.deletePerformerProfile('user-7');
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe('boom');
    });
  });
});
