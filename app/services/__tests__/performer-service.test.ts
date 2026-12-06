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
    ilike: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    range: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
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

  describe('findPerformerByName', () => {
    it('finds performer by case-insensitive name match', async () => {
      const matchedRow = mkDbRow({
        id: 'pf-match',
        user_id: 'u-match',
        stage_name: 'The Amazing Performer'
      });

      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [matchedRow], error: null });

      const { data, error } = await service.findPerformerByName('The Amazing Performer');

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.id).toBe('pf-match');
      expect(data!.stageName).toBe('The Amazing Performer');
      expect(mockSupabase.from).toHaveBeenCalledWith('performer_profiles');
      expect(builder.select).toHaveBeenCalledWith('*');
      expect(builder.ilike).toHaveBeenCalledWith('stage_name', 'the amazing performer');
      expect(builder.limit).toHaveBeenCalledWith(1);
    });

    it('returns null when no matches found', async () => {
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      const { data, error } = await service.findPerformerByName('Nonexistent');

      expect(error).toBeNull();
      expect(data).toBeNull();
    });

    it('returns null when data is null', async () => {
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: null, error: null });

      const { data, error } = await service.findPerformerByName('Someone');

      expect(error).toBeNull();
      expect(data).toBeNull();
    });

    it('returns error when database query fails', async () => {
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: null, error: { message: 'DB error' } });

      const { data, error } = await service.findPerformerByName('Error');

      expect(data).toBeNull();
      expect(error).toEqual({ message: 'DB error' });
    });

    it('catches exceptions and returns error', async () => {
      mockSupabase.from.mockImplementation(() => { throw new Error('exception'); });

      const { data, error } = await service.findPerformerByName('Test');

      expect(data).toBeNull();
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe('exception');
    });

    it('transforms first result correctly', async () => {
      const matchedRow = mkDbRow({
        id: 'pf-1',
        user_id: 'u-1',
        stage_name: 'Performer One',
        specialties: ['magic', 'juggling'],
        hourly_rate: 100
      });

      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [matchedRow], error: null });

      const { data } = await service.findPerformerByName('Performer One');

      expect(data!.stageName).toBe('Performer One');
      expect(data!.specialties).toEqual(['magic', 'juggling']);
      expect(data!.hourlyRate).toBe(100);
    });
  });

  describe('findOrCreatePerformerByName', () => {
    beforeEach(() => {
      // Reset the mock for each test
      (mockSupabase as any).auth = {
        getUser: jest.fn().mockResolvedValue({ data: { user: null }, error: null }) as any,
      };
    });

    it('returns existing performer when found', async () => {
      const existingPerformer = mkDbRow({
        id: 'pf-existing',
        user_id: 'u-existing',
        stage_name: 'Existing Performer'
      });

      // Mock findPerformerByName to return existing
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [existingPerformer], error: null });

      const { data, error } = await service.findOrCreatePerformerByName('Existing Performer');

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.id).toBe('pf-existing');
      expect(data!.stageName).toBe('Existing Performer');

      // Should not attempt to create
      expect(builder.insert).not.toHaveBeenCalled();
    });

    it('creates new performer when not found and userId provided', async () => {
      // First search returns nothing
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      const newPerformer = mkDbRow({
        id: 'pf-new',
        user_id: 'provided-user-id',
        stage_name: 'New Performer',
        bio: 'Performer profile for New Performer',
        specialties: [],
        experience_level: 'beginner',
        currency: 'USD',
        availability_status: 'available'
      });

      // Mock creation
      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: newPerformer, error: null });

      const { data, error } = await service.findOrCreatePerformerByName('New Performer', 'provided-user-id');

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.stageName).toBe('New Performer');
      expect(data!.userId).toBe('provided-user-id');

      const insertArgs = builder.insert.mock.calls[0][0];
      expect(insertArgs.user_id).toBe('provided-user-id');
      expect(insertArgs.stage_name).toBe('New Performer');
      expect(insertArgs.bio).toBe('Performer profile for New Performer');
      expect(insertArgs.experience_level).toBe('beginner');
    });

    it('creates new performer with authenticated user ID when available and no profile exists', async () => {
      const authUser = { id: 'auth-user-id' };
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });

      // First search returns nothing
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      // Mock check for existing profile (none exists)
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });

      const newPerformer = mkDbRow({
        id: 'pf-auth',
        user_id: 'auth-user-id',
        stage_name: 'Auth User Performer',
        bio: 'Performer profile for Auth User Performer',
        experience_level: 'beginner'
      });

      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: newPerformer, error: null });

      const { data, error } = await service.findOrCreatePerformerByName('Auth User Performer');

      expect(error).toBeNull();
      expect(data!.userId).toBe('auth-user-id');
    });

    it('uses null user_id when authenticated user already has a profile (external performer)', async () => {
      const authUser = { id: 'auth-user-id' };
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });

      // First search returns nothing
      let callCount = 0;
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          // First call: no existing performer by name
          return Promise.resolve({ data: [], error: null });
        }
        return Promise.resolve({ data: [], error: null });
      });

      // Mock check for existing profile (user already has one)
      const existingProfile = mkDbRow({ user_id: 'auth-user-id' });
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValueOnce({ data: existingProfile, error: null });

      const newPerformer = mkDbRow({
        id: 'pf-generated',
        user_id: null,
        stage_name: 'Another Performer',
        bio: 'Performer profile for Another Performer',
        experience_level: 'beginner'
      });

      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValueOnce({ data: newPerformer, error: null });

      const { data, error } = await service.findOrCreatePerformerByName('Another Performer');

      expect(error).toBeNull();
      expect(data!.stageName).toBe('Another Performer');
      // External performer: user_id must be null, not a generated UUID
      const insertedUserId = builder.insert.mock.calls[0][0].user_id;
      expect(insertedUserId).toBeNull();
    });

    it('uses null user_id when not authenticated (external performer)', async () => {
      // External performers have no Supabase auth account — user_id must be null
      // so the FK constraint is not evaluated (PostgreSQL skips FK for NULL values).
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      const newPerformer = mkDbRow({
        id: 'pf-gen',
        user_id: null,
        stage_name: 'Generated ID Performer',
        bio: 'Performer profile for Generated ID Performer',
        experience_level: 'beginner'
      });

      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: newPerformer, error: null });

      await service.findOrCreatePerformerByName('Generated ID Performer');

      const insertedUserId = builder.insert.mock.calls[0][0].user_id;
      expect(insertedUserId).toBeNull();
    });

    it('retries find on duplicate key error (23505)', async () => {
      // First search returns nothing
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      let searchCallCount = 0;
      builder.limit.mockImplementation(() => {
        searchCallCount++;
        if (searchCallCount === 1) {
          return Promise.resolve({ data: [], error: null });
        } else {
          // Retry find returns the performer
          const retryPerformer = mkDbRow({
            id: 'pf-retry',
            stage_name: 'Duplicate Performer'
          });
          return Promise.resolve({ data: [retryPerformer], error: null });
        }
      });

      // Mock creation with duplicate error
      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValueOnce({
        data: null,
        error: { code: '23505', message: 'duplicate key' }
      });

      const { data, error } = await service.findOrCreatePerformerByName('Duplicate Performer', 'some-user-id');

      expect(error).toBeNull();
      expect(data!.id).toBe('pf-retry');
      expect(data!.stageName).toBe('Duplicate Performer');
    });

    it('returns error when retry find fails after duplicate error', async () => {
      // First search returns nothing
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      let searchCallCount = 0;
      builder.limit.mockImplementation(() => {
        searchCallCount++;
        if (searchCallCount === 1) {
          return Promise.resolve({ data: [], error: null });
        } else {
          // Retry find also fails
          return Promise.resolve({ data: [], error: null });
        }
      });

      // Mock creation with duplicate error
      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({
        data: null,
        error: { code: '23505', message: 'duplicate key' }
      });

      const { data, error } = await service.findOrCreatePerformerByName('Failed Performer', 'some-user-id');

      expect(data).toBeNull();
      expect(error).toEqual({ code: '23505', message: 'duplicate key' });
    });

    it('returns error from findPerformerByName', async () => {
      // Mock find returning error
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: null, error: { message: 'search error' } });

      const { data, error } = await service.findOrCreatePerformerByName('Test');

      expect(data).toBeNull();
      expect(error).toEqual({ message: 'search error' });
    });

    it('returns error from createPerformerProfile when not duplicate', async () => {
      // First search returns nothing
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      // Mock creation with non-duplicate error
      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({
        data: null,
        error: { code: '42000', message: 'some other error' }
      });

      const { data, error } = await service.findOrCreatePerformerByName('Error Test', 'user-id');

      expect(data).toBeNull();
      expect(error).toEqual({ code: '42000', message: 'some other error' });
    });

    it('catches exceptions', async () => {
      mockSupabase.from.mockImplementation(() => { throw new Error('boom'); });

      const { data, error } = await service.findOrCreatePerformerByName('Exception Test');

      expect(data).toBeNull();
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe('boom');
    });
  });

  describe('external performer user_id handling', () => {
    it('inserts null user_id for each new external performer', async () => {
      // External performers (added by a producer by name) have no auth account.
      // user_id must be null so the FK constraint is not evaluated.
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      builder.insert.mockReturnValue(builder);
      builder.single
        .mockResolvedValueOnce({ data: mkDbRow({ id: 'pf-1', user_id: null, stage_name: 'Name One' }), error: null })
        .mockResolvedValueOnce({ data: mkDbRow({ id: 'pf-2', user_id: null, stage_name: 'Name Two' }), error: null });

      await service.findOrCreatePerformerByName('Name One');
      await service.findOrCreatePerformerByName('Name Two');

      expect(builder.insert.mock.calls[0][0].user_id).toBeNull();
      expect(builder.insert.mock.calls[1][0].user_id).toBeNull();
    });
  });

  describe('Edge Cases and Additional Coverage', () => {
    it('should handle null currency in createPerformerProfile', async () => {
      const input = {
        stageName: 'Test',
        specialties: ['magic'],
        experienceLevel: 'beginner' as const,
      };

      const returned = mkDbRow({
        id: 'pf-test',
        user_id: 'u-test',
        stage_name: 'Test',
        currency: null,
      });

      builder.insert.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: returned, error: null });

      const { data, error } = await service.createPerformerProfile('u-test', input);

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.currency).toBeNull();
    });

    it('should handle null availability_status in getPerformerProfile', async () => {
      const row = mkDbRow({ availability_status: null });

      builder.select.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: row, error: null });

      const { data, error } = await service.getPerformerProfile('user-1');

      expect(error).toBeNull();
      expect(data!.availabilityStatus).toBeNull();
    });

    it('should handle missing location fields', async () => {
      const row = mkDbRow({
        location_city: null,
        location_state: null,
        location_country: null,
      });

      builder.select.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: row, error: null });

      const { data, error } = await service.getPerformerProfile('user-1');

      expect(error).toBeNull();
      expect(data!.location).toEqual({ city: null, state: null, country: null });
    });

    it('should handle partial location in updatePerformerProfile', async () => {
      jest.useFakeTimers().setSystemTime(FIXED_NOW);

      const updates = {
        location: { city: 'New York' }
      };

      const updatedRow = mkDbRow({
        location_city: 'New York',
        updated_at: FIXED_NOW.toISOString(),
      });

      builder.update.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: updatedRow, error: null });

      const { data, error } = await service.updatePerformerProfile('user-1', updates);

      expect(error).toBeNull();
      expect(data!.location.city).toBe('New York');

      const updateArgs = builder.update.mock.calls[0][0];
      expect(updateArgs.location_city).toBe('New York');
      expect(updateArgs.location_state).toBeUndefined();
      expect(updateArgs.location_country).toBeUndefined();
    });

    it('should handle searchPerformers with only location city filter', async () => {
      builder.__setAwaitPayload({ data: [mkDbRow()], error: null, count: 1 });

      const criteria = {
        location: { city: 'Austin' }
      };

      await service.searchPerformers(criteria);

      expect(builder.eq).toHaveBeenCalledWith('location_city', 'Austin');
    });

    it('should handle searchPerformers with only hourly rate min', async () => {
      builder.__setAwaitPayload({ data: [mkDbRow()], error: null, count: 1 });

      const criteria = {
        hourlyRate: { min: 50 }
      };

      await service.searchPerformers(criteria);

      expect(builder.gte).toHaveBeenCalledWith('hourly_rate', 50);
      expect(builder.lte).not.toHaveBeenCalled();
    });

    it('should handle searchPerformers with only hourly rate max', async () => {
      builder.__setAwaitPayload({ data: [mkDbRow()], error: null, count: 1 });

      const criteria = {
        hourlyRate: { max: 200 }
      };

      await service.searchPerformers(criteria);

      expect(builder.lte).toHaveBeenCalledWith('hourly_rate', 200);
      expect(builder.gte).not.toHaveBeenCalled();
    });

    it('should handle searchPerformers with null data', async () => {
      builder.__setAwaitPayload({ data: null, error: null, count: 0 });

      const { data, error } = await service.searchPerformers();

      expect(error).toBeNull();
      expect(data!.performers).toEqual([]);
      expect(data!.pagination.totalCount).toBe(0);
    });

    it('should handle getUser returning error in findOrCreatePerformerByName', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: { user: null },
        error: { message: 'Auth error' }
      });

      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      const newPerformer = mkDbRow({
        id: 'pf-new',
        user_id: 'performer-generated-id',
        stage_name: 'Test'
      });

      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: newPerformer, error: null });

      const { data, error } = await service.findOrCreatePerformerByName('Test');

      expect(error).toBeNull();
      expect(data!.userId).toMatch(/^performer-/);
    });

    it('should handle getPerformerProfile returning error when checking existing profile', async () => {
      const authUser = { id: 'auth-user-id' };
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });

      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });

      builder.eq.mockReturnValue(builder);
      builder.single.mockResolvedValue({ data: null, error: { message: 'DB error' } });

      const newPerformer = mkDbRow({
        id: 'pf-new',
        user_id: 'performer-generated-id',
        stage_name: 'Test'
      });

      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValueOnce({ data: null, error: { message: 'DB error' } })
                    .mockResolvedValueOnce({ data: newPerformer, error: null });

      const { data, error } = await service.findOrCreatePerformerByName('Test');

      expect(error).toBeNull();
      expect(data!.userId).toMatch(/^performer-/);
    });
  });

  describe('listAllPerformers', () => {
    it('fetches all performers ordered by stage_name ascending and transforms rows', async () => {
      builder.__setAwaitPayload({
        data: [
          mkDbRow({ id: 'pf-1', stage_name: 'Claire Sundbye', user_id: null }),
          mkDbRow({ id: 'pf-2', stage_name: 'John McCombs', user_id: 'u-2' }),
        ],
        error: null,
      });

      const { data, error } = await service.listAllPerformers();

      expect(mockSupabase.from).toHaveBeenCalledWith('performer_profiles');
      expect(builder.select).toHaveBeenCalledWith('*');
      expect(builder.order).toHaveBeenCalledWith('stage_name', { ascending: true });
      expect(error).toBeNull();
      expect(data).toHaveLength(2);
      expect(data![0].stageName).toBe('Claire Sundbye');
      expect(data![0].userId).toBeNull();
      expect(data![1].stageName).toBe('John McCombs');
    });

    it('returns error when database query fails', async () => {
      builder.__setAwaitPayload({
        data: null,
        error: { message: 'RLS error' },
      });

      const { data, error } = await service.listAllPerformers();

      expect(data).toBeNull();
      expect(error).toEqual({ message: 'RLS error' });
    });
  });

  describe('findOrCreatePerformerByName with explicit null userId (external performer)', () => {
    it('creates external performer with user_id = null without claiming the signed-in user auth ID', async () => {
      mockSupabase.auth = {
        getUser: (jest.fn() as any).mockResolvedValue({ data: { user: { id: 'producer-auth-id' } }, error: null }),
      };
      builder.select.mockReturnValue(builder);
      builder.ilike.mockReturnValue(builder);
      builder.limit.mockResolvedValue({ data: [], error: null });
      builder.insert.mockReturnValue(builder);
      builder.single.mockResolvedValue({
        data: mkDbRow({ id: 'pf-ext', user_id: null, stage_name: 'External Comic' }),
        error: null,
      });

      const { data, error } = await service.findOrCreatePerformerByName('External Comic', null);

      expect(error).toBeNull();
      expect(data?.userId).toBeNull();
      expect(mockSupabase.auth.getUser).not.toHaveBeenCalled();
      expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: null }));
    });
  });

  describe('updatePerformerById and deletePerformerById', () => {
    it('updatePerformerById updates performer by id and returns mapped PerformerProfile', async () => {
      const updated = mkDbRow({ id: 'pf-1', stage_name: 'Renamed Comic', bio: 'Updated bio' });
      builder.update.mockReturnValue(builder);
      builder.eq.mockReturnValue(builder);
      builder.select.mockReturnValue(builder);
      builder.single.mockResolvedValueOnce({ data: updated, error: null });

      const { data, error } = await service.updatePerformerById('pf-1', {
        stageName: 'Renamed Comic',
        bio: 'Updated bio',
      });

      expect(error).toBeNull();
      expect(builder.eq).toHaveBeenCalledWith('id', 'pf-1');
      expect(data?.stageName).toBe('Renamed Comic');
      expect(data?.bio).toBe('Updated bio');
    });

    it('deletePerformerById deletes performer by id', async () => {
      builder.delete.mockReturnValue(builder);
      builder.eq.mockResolvedValueOnce({ error: null });

      const { error } = await service.deletePerformerById('pf-1');

      expect(error).toBeNull();
      expect(builder.delete).toHaveBeenCalled();
      expect(builder.eq).toHaveBeenCalledWith('id', 'pf-1');
    });
  });
});
