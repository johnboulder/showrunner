// ShowsService Unit Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

// Mock Supabase before importing
const mockSupabase = {
  from: jest.fn(),
  auth: {
    getUser: jest.fn()
  }
};

jest.mock('../../config/supabase', () => ({
  get supabase() { return mockSupabase; }
}));

import { showsService, getShowPermissions, type Show, type ShowInstance, type CreateShowData, type CreateShowInstanceData } from '../shows-service';

// Test data factories
const createMockShow = (overrides: Partial<Show> = {}): Show => ({
  id: 'show-123',
  created_by: 'user-456',
  org_id: 'org-1',
  title: 'Test Show',
  description: 'A test show description',
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-01T00:00:00Z',
  ...overrides
});

const createMockShowInstance = (overrides: Partial<ShowInstance> = {}): ShowInstance => ({
  id: 'instance-123',
  show_id: 'show-123',
  created_by: 'user-456',
  show_date: '2023-12-25T19:00:00Z',
  notes: 'Holiday special show',
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-01T00:00:00Z',
  ...overrides
});

const createMockUser = (overrides: any = {}) => ({
  id: 'user-456',
  email: 'test@example.com',
  ...overrides
});

describe('ShowsService', () => {
  let mockFrom: jest.Mock;
  let mockSelect: jest.Mock;
  let mockInsert: jest.Mock;
  let mockUpdate: jest.Mock;
  let mockDelete: jest.Mock;
  let mockOrder: jest.Mock;
  let mockEq: jest.Mock;
  let mockSingle: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    // Create mock chain methods
    mockSelect = jest.fn();
    mockInsert = jest.fn();
    mockUpdate = jest.fn();
    mockDelete = jest.fn();
    mockOrder = jest.fn();
    mockEq = jest.fn();
    mockSingle = jest.fn();

    // Set up method chaining
    mockSelect.mockReturnValue({ order: mockOrder, eq: mockEq });
    mockOrder.mockReturnValue({ data: [], error: null });
    mockInsert.mockReturnValue({ select: mockSelect });
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockEq.mockReturnValue({ select: mockSelect, order: mockOrder, eq: mockEq });
    mockDelete.mockReturnValue({ eq: mockEq });

    // Default from mock
    mockFrom = jest.fn().mockReturnValue({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete
    });

    mockSupabase.from = mockFrom;

    // Default auth mock
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: createMockUser() }
    });
  });

  describe('Shows CRUD Operations', () => {
    describe('getShows', () => {
      it('should fetch all shows ordered by created_at descending', async () => {
        const mockShows = [
          createMockShow({ id: 'show-1', title: 'Show 1' }),
          createMockShow({ id: 'show-2', title: 'Show 2' })
        ];

        mockOrder.mockResolvedValueOnce({
          data: mockShows,
          error: null
        });

        const result = await showsService.getShows();

        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockSelect).toHaveBeenCalledWith('*');
        expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false });
        expect(result).toEqual({
          data: mockShows,
          error: null
        });
      });

      it('should handle database errors when fetching shows', async () => {
        const mockError = { message: 'Database connection failed' };
        mockOrder.mockResolvedValueOnce({
          data: null,
          error: mockError
        });

        const result = await showsService.getShows();

        expect(result).toEqual({
          data: null,
          error: mockError
        });
      });

      it('should return empty array when no shows exist', async () => {
        mockOrder.mockResolvedValueOnce({
          data: [],
          error: null
        });

        const result = await showsService.getShows();

        expect(result).toEqual({
          data: [],
          error: null
        });
      });
    });

    describe('createShow', () => {
      it('should create a new show with authenticated user', async () => {
        const createData: CreateShowData = {
          title: 'New Show',
          description: 'A brand new show',
          org_id: 'org-1'
        };

        const mockCreatedShow = createMockShow(createData);
        
        mockSingle.mockResolvedValueOnce({
          data: mockCreatedShow,
          error: null
        });

        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShow(createData);

        expect(mockSupabase.auth.getUser).toHaveBeenCalled();
        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockInsert).toHaveBeenCalledWith([{
          ...createData,
          created_by: 'user-456'
        }]);
        expect(mockSelect).toHaveBeenCalled();
        expect(mockSingle).toHaveBeenCalled();
        expect(result).toEqual({
          data: mockCreatedShow,
          error: null
        });
      });

      it('should return error when user is not authenticated', async () => {
        mockSupabase.auth.getUser.mockResolvedValueOnce({
          data: { user: null }
        });

        const createData: CreateShowData = {
          title: 'New Show',
          description: 'A brand new show',
          org_id: 'org-1'
        };

        const result = await showsService.createShow(createData);

        expect(result).toEqual({
          data: null,
          error: { message: 'User not authenticated' }
        });
        expect(mockFrom).not.toHaveBeenCalled();
      });

      it('should handle database errors during show creation', async () => {
        const createData: CreateShowData = {
          title: 'New Show',
          org_id: 'org-1'
        };

        const mockError = { message: 'Unique constraint violation' };
        mockSingle.mockResolvedValueOnce({
          data: null,
          error: mockError
        });

        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShow(createData);

        expect(result).toEqual({
          data: null,
          error: mockError
        });
      });

      it('should create show without description', async () => {
        const createData: CreateShowData = {
          title: 'Show Without Description',
          org_id: 'org-1'
        };

        const mockCreatedShow = createMockShow({
          ...createData,
          description: undefined
        });
        
        mockSingle.mockResolvedValueOnce({
          data: mockCreatedShow,
          error: null
        });

        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShow(createData);

        expect(mockInsert).toHaveBeenCalledWith([{
          title: 'Show Without Description',
          org_id: 'org-1',
          created_by: 'user-456'
        }]);
        expect(result.data).toEqual(mockCreatedShow);
      });

      it('should handle authentication service errors', async () => {
        mockSupabase.auth.getUser.mockRejectedValueOnce(new Error('Auth service unavailable'));

        const createData: CreateShowData = {
          title: 'New Show',
          org_id: 'org-1'
        };

        await expect(showsService.createShow(createData)).rejects.toThrow('Auth service unavailable');
      });

      it('should return validation error without calling supabase when org_id is missing or empty', async () => {
        const result = await showsService.createShow({
          title: 'Show Without Org',
          org_id: '',
        });

        expect(result).toEqual({
          data: null,
          error: { message: 'An active organization is required to create a show.' },
        });
        expect(mockFrom).not.toHaveBeenCalled();
      });

      it('should return RLS 42501 error when insert fails row-level security', async () => {
        const rlsError = {
          code: '42501',
          details: null,
          hint: null,
          message: 'new row violates row-level security policy for table "shows"',
        };
        mockSingle.mockResolvedValueOnce({
          data: null,
          error: rlsError,
        });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShow({
          title: 'Blocked Show',
          org_id: 'org-1',
        });

        expect(result).toEqual({
          data: null,
          error: rlsError,
        });
      });
    });

    describe('updateShow', () => {
      it('should update an existing show', async () => {
        const showId = 'show-123';
        const updateData = {
          title: 'Updated Show Title',
          description: 'Updated description'
        };

        const mockUpdatedShow = createMockShow({
          id: showId,
          ...updateData,
          updated_at: '2023-01-02T00:00:00Z'
        });

        mockSingle.mockResolvedValueOnce({
          data: mockUpdatedShow,
          error: null
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.updateShow(showId, updateData);

        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockUpdate).toHaveBeenCalledWith({
          ...updateData,
          updated_at: expect.any(String)
        });
        expect(mockEq).toHaveBeenCalledWith('id', showId);
        expect(result).toEqual({
          data: mockUpdatedShow,
          error: null
        });
      });

      it('should handle partial updates', async () => {
        const showId = 'show-123';
        const updateData = { title: 'Only Title Updated' };

        const mockUpdatedShow = createMockShow({
          id: showId,
          title: 'Only Title Updated'
        });

        mockSingle.mockResolvedValueOnce({
          data: mockUpdatedShow,
          error: null
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.updateShow(showId, updateData);

        expect(mockUpdate).toHaveBeenCalledWith({
          title: 'Only Title Updated',
          updated_at: expect.any(String)
        });
        expect(result.data).toEqual(mockUpdatedShow);
      });

      it('should handle non-existent show updates', async () => {
        const showId = 'non-existent-show';
        const updateData = { title: 'Updated Title' };

        const mockError = { message: 'No rows updated', code: '42P01' };
        mockSingle.mockResolvedValueOnce({
          data: null,
          error: mockError
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.updateShow(showId, updateData);

        expect(result).toEqual({
          data: null,
          error: mockError
        });
      });

      it('should automatically set updated_at timestamp', async () => {
        const showId = 'show-123';
        const updateData = { title: 'Updated Show' };

        mockSingle.mockResolvedValueOnce({
          data: createMockShow(),
          error: null
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        await showsService.updateShow(showId, updateData);

        const updateCall = mockUpdate.mock.calls[0][0];
        expect(updateCall).toHaveProperty('updated_at');
        expect(typeof updateCall.updated_at).toBe('string');
        expect(new Date(updateCall.updated_at).getTime()).toBeGreaterThan(0);
      });
    });

    describe('deleteShow', () => {
      it('should delete an existing show', async () => {
        const showId = 'show-123';

        mockEq.mockResolvedValueOnce({ error: null });

        const result = await showsService.deleteShow(showId);

        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockDelete).toHaveBeenCalled();
        expect(mockEq).toHaveBeenCalledWith('id', showId);
        expect(result).toEqual({ error: null });
      });

      it('should handle deletion of non-existent show', async () => {
        const showId = 'non-existent-show';
        const mockError = { message: 'Show not found', code: '42P01' };

        mockEq.mockResolvedValueOnce({ error: mockError });

        const result = await showsService.deleteShow(showId);

        expect(result).toEqual({ error: mockError });
      });

      it('should handle database errors during deletion', async () => {
        const showId = 'show-123';
        const mockError = { message: 'Foreign key constraint violation' };

        mockEq.mockResolvedValueOnce({ error: mockError });

        const result = await showsService.deleteShow(showId);

        expect(result).toEqual({ error: mockError });
      });
    });
  });

  describe('Show Instances CRUD Operations', () => {
    describe('getShowInstances', () => {
      it('should fetch all instances for a show ordered by show_date ascending', async () => {
        const showId = 'show-123';
        const mockInstances = [
          createMockShowInstance({ id: 'instance-1', show_date: '2023-12-20T19:00:00Z' }),
          createMockShowInstance({ id: 'instance-2', show_date: '2023-12-25T19:00:00Z' })
        ];

        mockOrder.mockResolvedValueOnce({
          data: mockInstances,
          error: null
        });

        mockEq.mockReturnValue({ order: mockOrder });

        const result = await showsService.getShowInstances(showId);

        expect(mockFrom).toHaveBeenCalledWith('show_instances');
        expect(mockSelect).toHaveBeenCalledWith('*');
        expect(mockEq).toHaveBeenCalledWith('show_id', showId);
        expect(mockOrder).toHaveBeenCalledWith('show_date', { ascending: true });
        expect(result).toEqual({
          data: mockInstances,
          error: null
        });
      });

      it('should return empty array when show has no instances', async () => {
        const showId = 'show-123';

        mockOrder.mockResolvedValueOnce({
          data: [],
          error: null
        });

        mockEq.mockReturnValue({ order: mockOrder });

        const result = await showsService.getShowInstances(showId);

        expect(result).toEqual({
          data: [],
          error: null
        });
      });

      it('should handle database errors when fetching show instances', async () => {
        const showId = 'show-123';
        const mockError = { message: 'Database timeout' };

        mockOrder.mockResolvedValueOnce({
          data: null,
          error: mockError
        });

        mockEq.mockReturnValue({ order: mockOrder });

        const result = await showsService.getShowInstances(showId);

        expect(result).toEqual({
          data: null,
          error: mockError
        });
      });
    });

    describe('createShowInstance', () => {
      it('should create a new show instance with authenticated user', async () => {
        const createData: CreateShowInstanceData = {
          show_id: 'show-123',
          show_date: '2023-12-25T19:00:00Z',
          notes: 'Christmas special'
        };

        const mockCreatedInstance = createMockShowInstance(createData);
        
        mockSingle.mockResolvedValueOnce({
          data: mockCreatedInstance,
          error: null
        });

        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShowInstance(createData);

        expect(mockSupabase.auth.getUser).toHaveBeenCalled();
        expect(mockFrom).toHaveBeenCalledWith('show_instances');
        expect(mockInsert).toHaveBeenCalledWith([{
          ...createData,
          created_by: 'user-456'
        }]);
        expect(result).toEqual({
          data: mockCreatedInstance,
          error: null
        });
      });

      it('should create show instance without notes', async () => {
        const createData: CreateShowInstanceData = {
          show_id: 'show-123',
          show_date: '2023-12-25T19:00:00Z'
        };

        const mockCreatedInstance = createMockShowInstance({
          ...createData,
          notes: undefined
        });
        
        mockSingle.mockResolvedValueOnce({
          data: mockCreatedInstance,
          error: null
        });

        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShowInstance(createData);

        expect(mockInsert).toHaveBeenCalledWith([{
          show_id: 'show-123',
          show_date: '2023-12-25T19:00:00Z',
          created_by: 'user-456'
        }]);
        expect(result.data).toEqual(mockCreatedInstance);
      });

      it('should return error when user is not authenticated', async () => {
        mockSupabase.auth.getUser.mockResolvedValueOnce({
          data: { user: null }
        });

        const createData: CreateShowInstanceData = {
          show_id: 'show-123',
          show_date: '2023-12-25T19:00:00Z'
        };

        const result = await showsService.createShowInstance(createData);

        expect(result).toEqual({
          data: null,
          error: { message: 'User not authenticated' }
        });
        expect(mockFrom).not.toHaveBeenCalled();
      });

      it('should handle foreign key constraint violations', async () => {
        const createData: CreateShowInstanceData = {
          show_id: 'non-existent-show',
          show_date: '2023-12-25T19:00:00Z'
        };

        const mockError = { message: 'Foreign key constraint violation', code: '23503' };
        mockSingle.mockResolvedValueOnce({
          data: null,
          error: mockError
        });

        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShowInstance(createData);

        expect(result).toEqual({
          data: null,
          error: mockError
        });
      });
    });

    describe('updateShowInstance', () => {
      it('should update an existing show instance', async () => {
        const instanceId = 'instance-123';
        const updateData = {
          show_date: '2023-12-26T20:00:00Z',
          notes: 'Updated notes'
        };

        const mockUpdatedInstance = createMockShowInstance({
          id: instanceId,
          ...updateData,
          updated_at: '2023-01-02T00:00:00Z'
        });

        mockSingle.mockResolvedValueOnce({
          data: mockUpdatedInstance,
          error: null
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.updateShowInstance(instanceId, updateData);

        expect(mockFrom).toHaveBeenCalledWith('show_instances');
        expect(mockUpdate).toHaveBeenCalledWith({
          ...updateData,
          updated_at: expect.any(String)
        });
        expect(mockEq).toHaveBeenCalledWith('id', instanceId);
        expect(result).toEqual({
          data: mockUpdatedInstance,
          error: null
        });
      });

      it('should handle partial updates', async () => {
        const instanceId = 'instance-123';
        const updateData = { notes: 'Only notes updated' };

        const mockUpdatedInstance = createMockShowInstance({
          id: instanceId,
          notes: 'Only notes updated'
        });

        mockSingle.mockResolvedValueOnce({
          data: mockUpdatedInstance,
          error: null
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.updateShowInstance(instanceId, updateData);

        expect(mockUpdate).toHaveBeenCalledWith({
          notes: 'Only notes updated',
          updated_at: expect.any(String)
        });
        expect(result.data).toEqual(mockUpdatedInstance);
      });

      it('should automatically set updated_at timestamp', async () => {
        const instanceId = 'instance-123';
        const updateData = { notes: 'Updated notes' };

        mockSingle.mockResolvedValueOnce({
          data: createMockShowInstance(),
          error: null
        });

        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ single: mockSingle });

        await showsService.updateShowInstance(instanceId, updateData);

        const updateCall = mockUpdate.mock.calls[0][0];
        expect(updateCall).toHaveProperty('updated_at');
        expect(typeof updateCall.updated_at).toBe('string');
        expect(new Date(updateCall.updated_at).getTime()).toBeGreaterThan(0);
      });
    });

    describe('deleteShowInstance', () => {
      it('should delete an existing show instance', async () => {
        const instanceId = 'instance-123';

        mockEq.mockResolvedValueOnce({ error: null });

        const result = await showsService.deleteShowInstance(instanceId);

        expect(mockFrom).toHaveBeenCalledWith('show_instances');
        expect(mockDelete).toHaveBeenCalled();
        expect(mockEq).toHaveBeenCalledWith('id', instanceId);
        expect(result).toEqual({ error: null });
      });

      it('should handle deletion of non-existent show instance', async () => {
        const instanceId = 'non-existent-instance';
        const mockError = { message: 'Show instance not found' };

        mockEq.mockResolvedValueOnce({ error: mockError });

        const result = await showsService.deleteShowInstance(instanceId);

        expect(result).toEqual({ error: mockError });
      });
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle malformed show data gracefully', async () => {
      const createData: CreateShowData = {
        title: '', // Empty title
        description: 'A', // Very short description
        org_id: 'org-1'
      };

      // Service should still attempt to create, database will handle validation
      const mockError = { message: 'Title cannot be empty', code: '23502' };
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: mockError
      });

      mockSelect.mockReturnValue({ single: mockSingle });

      const result = await showsService.createShow(createData);

      expect(result.error).toEqual(mockError);
    });

    it('should handle network timeouts', async () => {
      mockOrder.mockRejectedValueOnce(new Error('Network timeout'));

      await expect(showsService.getShows()).rejects.toThrow('Network timeout');
    });

    it('should handle invalid date formats in show instances', async () => {
      const createData: CreateShowInstanceData = {
        show_id: 'show-123',
        show_date: 'invalid-date'
      };

      const mockError = { message: 'Invalid date format', code: '22008' };
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: mockError
      });

      mockSelect.mockReturnValue({ single: mockSingle });

      const result = await showsService.createShowInstance(createData);

      expect(result.error).toEqual(mockError);
    });

    it('should handle extremely long notes gracefully', async () => {
      const longNotes = 'A'.repeat(10000); // Very long string
      const createData: CreateShowInstanceData = {
        show_id: 'show-123',
        show_date: '2023-12-25T19:00:00Z',
        notes: longNotes
      };

      const mockError = { message: 'Notes too long', code: '22001' };
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: mockError
      });

      mockSelect.mockReturnValue({ single: mockSingle });

      const result = await showsService.createShowInstance(createData);

      expect(result.error).toEqual(mockError);
    });
  });

  describe('Show Instance Performers Operations', () => {
    describe('addPerformerToShowInstance', () => {
      it('should forward performance_time to Supabase insert call', async () => {
        const performerData = {
          show_instance_id: 'instance-123',
          performer_id: 'performer-456',
          position: 0,
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          performance_time: '15m',
        };

        const mockResult = { id: 'ip-123', ...performerData };
        mockSingle.mockResolvedValueOnce({ data: mockResult, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });

        await showsService.addPerformerToShowInstance(performerData);

        expect(mockInsert).toHaveBeenCalledWith([
          expect.objectContaining({ performance_time: '15m' })
        ]);
      });

      it('should work without performance_time (optional field)', async () => {
        const performerData = {
          show_instance_id: 'instance-123',
          performer_id: 'performer-456',
          position: 0,
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
        };

        const mockResult = { id: 'ip-123', ...performerData };
        mockSingle.mockResolvedValueOnce({ data: mockResult, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.addPerformerToShowInstance(performerData);
        expect(result.error).toBeNull();
      });
    });
  });

  // --- T014: Org-scoped show operations ---

  describe('Org-Scoped Shows', () => {
    describe('getShows with orgId', () => {
      it('should filter shows by org_id', async () => {
        const mockShows = [
          createMockShow({ id: 'show-1', title: 'Org Show 1' }),
          createMockShow({ id: 'show-2', title: 'Org Show 2' }),
        ];

        mockOrder.mockResolvedValueOnce({ data: mockShows, error: null });
        mockEq.mockReturnValue({ order: mockOrder, eq: mockEq });
        mockSelect.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ select: mockSelect });

        const result = await showsService.getShows('org-123');

        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockEq).toHaveBeenCalledWith('org_id', 'org-123');
        expect(result.data).toEqual(mockShows);
        expect(result.error).toBeNull();
      });

      it('should return empty array when org has no shows', async () => {
        mockOrder.mockResolvedValueOnce({ data: [], error: null });
        mockEq.mockReturnValue({ order: mockOrder, eq: mockEq });
        mockSelect.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ select: mockSelect });

        const result = await showsService.getShows('empty-org');

        expect(result.data).toEqual([]);
        expect(result.error).toBeNull();
      });
    });

    describe('createShow with org_id', () => {
      it('should create a show with org_id', async () => {
        const mockUser = createMockUser();
        mockSupabase.auth.getUser.mockResolvedValueOnce({
          data: { user: mockUser },
          error: null,
        });

        const mockNewShow = createMockShow({ id: 'new-show', title: 'Org Show' });
        mockSingle.mockResolvedValueOnce({ data: mockNewShow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockInsert.mockReturnValue({ select: mockSelect });
        mockFrom.mockReturnValue({ insert: mockInsert });

        const result = await showsService.createShow({
          title: 'Org Show',
          description: 'A show',
          org_id: 'org-123',
        });

        expect(mockInsert).toHaveBeenCalledWith([
          expect.objectContaining({
            title: 'Org Show',
            description: 'A show',
            org_id: 'org-123',
          }),
        ]);
        expect(result.data).toEqual(mockNewShow);
        expect(result.error).toBeNull();
      });
    });

    describe('spreadsheet batch queries and dropped status', () => {
      it('updatePerformerBookingStatus supports dropped status and sets cancelled_at', async () => {
        const updatedRow = {
          id: 'sip-1',
          booking_status: 'dropped',
          cancelled_at: '2026-01-01T00:00:00Z',
        };
        mockSingle.mockResolvedValueOnce({ data: updatedRow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });
        mockUpdate.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ update: mockUpdate });

        const result = await showsService.updatePerformerBookingStatus('sip-1', 'dropped');

        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            booking_status: 'dropped',
            cancelled_at: expect.any(String),
          })
        );
        expect(result.data).toEqual(updatedRow);
        expect(result.error).toBeNull();
      });

      it('getShowInstancesWithPerformers fetches joined performers sorted by position ascending', async () => {
        const rawInstances = [
          {
            ...createMockShowInstance({ id: 'inst-1', show_id: 'show-1' }),
            performers: [
              { id: 'sip-2', position: 2, performer_id: 'p-2' },
              { id: 'sip-0', position: 0, performer_id: 'p-0' },
              { id: 'sip-1', position: 1, performer_id: 'p-1' },
            ],
          },
        ];
        mockOrder.mockResolvedValueOnce({ data: rawInstances, error: null });
        mockEq.mockReturnValue({ order: mockOrder });
        mockSelect.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ select: mockSelect });

        const result = await showsService.getShowInstancesWithPerformers('show-1');

        expect(mockFrom).toHaveBeenCalledWith('show_instances');
        expect(mockEq).toHaveBeenCalledWith('show_id', 'show-1');
        expect(mockOrder).toHaveBeenCalledWith('show_date', { ascending: true });
        expect(result.error).toBeNull();
        expect(result.data?.[0].performers?.map(p => p.position)).toEqual([0, 1, 2]);
      });

      it('getShowInstancesWithPerformers propagates error when query fails', async () => {
        const dbError = { message: 'Failed to load instances' };
        mockOrder.mockResolvedValueOnce({ data: null, error: dbError });
        mockEq.mockReturnValue({ order: mockOrder });
        mockSelect.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ select: mockSelect });

        const result = await showsService.getShowInstancesWithPerformers('show-1');

        expect(result.data).toBeNull();
        expect(result.error).toEqual(dbError);
      });

      it('getOrgBookingHistory filters by org_id and flattens nested show_instance fields', async () => {
        const rawHistory = [
          {
            id: 'sip-1',
            show_instance_id: 'inst-1',
            performer_id: 'p-1',
            booking_status: 'confirmed',
            performance_role: null,
            show_instance: {
              id: 'inst-1',
              show_id: 'show-1',
              show_date: '2026-01-06T20:00:00Z',
              show: { org_id: 'org-1' },
            },
          },
        ];
        mockEq.mockResolvedValueOnce({ data: rawHistory, error: null });
        mockSelect.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ select: mockSelect });

        const result = await showsService.getOrgBookingHistory('org-1');

        expect(mockFrom).toHaveBeenCalledWith('show_instance_performers');
        expect(mockEq).toHaveBeenCalledWith('show_instance.show.org_id', 'org-1');
        expect(result.error).toBeNull();
        expect(result.data).toEqual([
          {
            id: 'sip-1',
            show_instance_id: 'inst-1',
            performer_id: 'p-1',
            booking_status: 'confirmed',
            performance_role: null,
            show_id: 'show-1',
            show_date: '2026-01-06T20:00:00Z',
          },
        ]);
      });

      it('reorderShowInstancePerformers updates each row and surfaces first error if one fails', async () => {
        mockSingle
          .mockResolvedValueOnce({ data: { id: 'a', position: 0 }, error: null })
          .mockResolvedValueOnce({ data: null, error: { message: 'Update failed' } });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });
        mockUpdate.mockReturnValue({ eq: mockEq });
        mockFrom.mockReturnValue({ update: mockUpdate });

        const result = await showsService.reorderShowInstancePerformers([
          { id: 'a', position: 0 },
          { id: 'b', position: 1 },
        ]);

        expect(mockUpdate).toHaveBeenCalledTimes(2);
        expect(result.error).toEqual({ message: 'Update failed' });
      });
    });
  });

  describe('Show Settings, Ticket URL & Archival', () => {
    describe('getShows archival filtering', () => {
      it('defaults to filtering is_archived = false', async () => {
        const mockShows = [createMockShow({ id: 'show-1' })];
        mockOrder.mockResolvedValueOnce({ data: mockShows, error: null });

        const result = await showsService.getShows('org-1');

        expect(mockEq).toHaveBeenCalledWith('org_id', 'org-1');
        expect(mockEq).toHaveBeenCalledWith('is_archived', false);
        expect(result).toEqual({ data: mockShows, error: null });
      });

      it('filters is_archived = true when archivedOnly is true', async () => {
        const mockShows = [createMockShow({ id: 'show-archived', is_archived: true })];
        mockOrder.mockResolvedValueOnce({ data: mockShows, error: null });

        const result = await showsService.getShows('org-1', { archivedOnly: true });

        expect(mockEq).toHaveBeenCalledWith('org_id', 'org-1');
        expect(mockEq).toHaveBeenCalledWith('is_archived', true);
        expect(result).toEqual({ data: mockShows, error: null });
      });

      it('does not add an is_archived filter when includeArchived is true', async () => {
        const mockShows = [createMockShow({ id: 'show-1' })];
        mockOrder.mockResolvedValueOnce({ data: mockShows, error: null });

        const result = await showsService.getShows('org-1', { includeArchived: true });

        expect(mockEq).toHaveBeenCalledWith('org_id', 'org-1');
        expect(mockEq).not.toHaveBeenCalledWith('is_archived', expect.anything());
        expect(result).toEqual({ data: mockShows, error: null });
      });
    });

    describe('archiveShow', () => {
      it('authenticates user and updates archival fields', async () => {
        const archivedShow = createMockShow({
          id: 'show-1',
          is_archived: true,
          archived_by: 'user-456',
        });
        mockSingle.mockResolvedValueOnce({ data: archivedShow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });

        const result = await showsService.archiveShow('show-1');

        expect(mockSupabase.auth.getUser).toHaveBeenCalled();
        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockUpdate).toHaveBeenCalledWith({
          is_archived: true,
          archived_at: expect.any(String),
          archived_by: 'user-456',
          updated_at: expect.any(String),
        });
        expect(mockEq).toHaveBeenCalledWith('id', 'show-1');
        expect(result).toEqual({ data: archivedShow, error: null });
      });

      it('returns error when user is not authenticated', async () => {
        mockSupabase.auth.getUser.mockResolvedValueOnce({
          data: { user: null },
        });

        const result = await showsService.archiveShow('show-1');

        expect(result).toEqual({
          data: null,
          error: { message: 'User not authenticated' },
        });
        expect(mockFrom).not.toHaveBeenCalled();
      });
    });

    describe('unarchiveShow', () => {
      it('clears archival fields and returns updated show', async () => {
        const restoredShow = createMockShow({
          id: 'show-1',
          is_archived: false,
          archived_at: null,
          archived_by: null,
        });
        mockSingle.mockResolvedValueOnce({ data: restoredShow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });

        const result = await showsService.unarchiveShow('show-1');

        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockUpdate).toHaveBeenCalledWith({
          is_archived: false,
          archived_at: null,
          archived_by: null,
          updated_at: expect.any(String),
        });
        expect(mockEq).toHaveBeenCalledWith('id', 'show-1');
        expect(result).toEqual({ data: restoredShow, error: null });
      });
    });

    describe('show settings and ticket_url forwarding', () => {
      it('updateShow forwards default_performer_time and message_template', async () => {
        const updatedShow = createMockShow({
          id: 'show-1',
          default_performer_time: '7m',
          message_template: 'Hi [Date]',
        });
        mockSingle.mockResolvedValueOnce({ data: updatedShow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });

        const result = await showsService.updateShow('show-1', {
          default_performer_time: '7m',
          message_template: 'Hi [Date]',
        });

        expect(mockUpdate).toHaveBeenCalledWith({
          default_performer_time: '7m',
          message_template: 'Hi [Date]',
          updated_at: expect.any(String),
        });
        expect(result).toEqual({ data: updatedShow, error: null });
      });

      it('createShowInstance forwards ticket_url', async () => {
        const createdInstance = createMockShowInstance({
          id: 'inst-1',
          ticket_url: 'https://tickets.example.com/show-1',
        });
        mockSingle.mockResolvedValueOnce({ data: createdInstance, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });

        const result = await showsService.createShowInstance({
          show_id: 'show-123',
          show_date: '2026-12-10T20:00:00Z',
          ticket_url: 'https://tickets.example.com/show-1',
        });

        expect(mockInsert).toHaveBeenCalledWith([
          {
            show_id: 'show-123',
            show_date: '2026-12-10T20:00:00Z',
            ticket_url: 'https://tickets.example.com/show-1',
            created_by: 'user-456',
          },
        ]);
        expect(result).toEqual({ data: createdInstance, error: null });
      });

      it('updateShowInstance forwards ticket_url', async () => {
        const updatedInstance = createMockShowInstance({
          id: 'inst-1',
          ticket_url: 'https://tickets.example.com/updated',
        });
        mockSingle.mockResolvedValueOnce({ data: updatedInstance, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });

        const result = await showsService.updateShowInstance('inst-1', {
          ticket_url: 'https://tickets.example.com/updated',
        });

        expect(mockUpdate).toHaveBeenCalledWith({
          ticket_url: 'https://tickets.example.com/updated',
          updated_at: expect.any(String),
        });
        expect(mockEq).toHaveBeenCalledWith('id', 'inst-1');
        expect(result).toEqual({ data: updatedInstance, error: null });
      });
    });

    describe('Show Sharing, Permissions & Duplicate Instance', () => {
      it('getShowPermissions returns expected capabilities per role', () => {
        expect(getShowPermissions('owner')).toEqual({
          canView: true,
          canManageLineup: true,
          canManageDates: true,
          canEditSettings: true,
          canArchiveOrDelete: true,
          canManageShares: true,
        });
        expect(getShowPermissions('admin')).toEqual(getShowPermissions('owner'));
        expect(getShowPermissions('editor')).toEqual({
          canView: true,
          canManageLineup: true,
          canManageDates: true,
          canEditSettings: true,
          canArchiveOrDelete: false,
          canManageShares: false,
        });
        expect(getShowPermissions('viewer')).toEqual({
          canView: true,
          canManageLineup: false,
          canManageDates: false,
          canEditSettings: false,
          canArchiveOrDelete: false,
          canManageShares: false,
        });
        expect(getShowPermissions(null)).toEqual({
          canView: false,
          canManageLineup: false,
          canManageDates: false,
          canEditSettings: false,
          canArchiveOrDelete: false,
          canManageShares: false,
        });
      });

      it('calls RPCs for getShareableOrgUsers, getShowShares, and shareShowByEmail', async () => {
        (mockSupabase as any).rpc = jest.fn()
          .mockResolvedValueOnce({ data: [{ user_id: 'u-2', email: 'b@x.com', org_role: 'member' }], error: null })
          .mockResolvedValueOnce({ data: [{ id: 'sh-1', show_id: 's-1', user_id: 'u-2', email: 'b@x.com', role: 'editor', created_at: '2026-01-01' }], error: null })
          .mockResolvedValueOnce({ data: [{ id: 'sh-1', show_id: 's-1', user_id: 'u-2', email: 'b@x.com', role: 'admin', created_at: '2026-01-01' }], error: null });

        const usersRes = await showsService.getShareableOrgUsers('org-1');
        expect((mockSupabase as any).rpc).toHaveBeenCalledWith('get_shareable_org_users', { target_org_id: 'org-1' });
        expect(usersRes.data).toHaveLength(1);

        const sharesRes = await showsService.getShowShares('s-1');
        expect((mockSupabase as any).rpc).toHaveBeenCalledWith('get_show_shares_with_users', { target_show_id: 's-1' });
        expect(sharesRes.data).toHaveLength(1);

        const shareRes = await showsService.shareShowByEmail('s-1', 'b@x.com', 'admin');
        expect((mockSupabase as any).rpc).toHaveBeenCalledWith('share_show_by_email', {
          target_show_id: 's-1',
          target_email: 'b@x.com',
          target_role: 'admin',
        });
        expect(shareRes.data?.role).toBe('admin');
      });

      it('updates and removes show shares', async () => {
        mockSingle.mockResolvedValueOnce({ data: { id: 'sh-1', role: 'viewer' }, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });
        mockUpdate.mockReturnValue({ eq: mockEq });

        const updRes = await showsService.updateShowShareRole('sh-1', 'viewer');
        expect(mockFrom).toHaveBeenCalledWith('show_shares');
        expect(updRes.data?.role).toBe('viewer');

        mockEq.mockResolvedValueOnce({ error: null });
        mockDelete.mockReturnValue({ eq: mockEq });
        const delRes = await showsService.removeShowShare('sh-1');
        expect(delRes.error).toBeNull();
      });

      it('duplicateShowInstance copies non-dropped performers with pending status', async () => {
        const source = {
          id: 'inst-src',
          show_id: 'show-1',
          created_by: 'user-456',
          show_date: '2026-12-10T20:00:00Z',
          notes: 'Original notes',
          ticket_url: 'https://tickets.example.com',
          performers: [
            { id: 'p-a', performer_id: 'perf-1', position: 0, performance_role: null, booking_status: 'confirmed', payment_currency: 'USD', performance_time: '7m' },
            { id: 'p-b', performer_id: 'perf-2', position: 1, performance_role: null, booking_status: 'dropped', payment_currency: 'USD', performance_time: '10m' },
          ],
        };
        const createdInst = createMockShowInstance({ id: 'inst-dup', show_id: 'show-1', show_date: '2026-12-17T20:00:00Z' });

        mockSingle
          .mockResolvedValueOnce({ data: source, error: null })
          .mockResolvedValueOnce({ data: createdInst, error: null });
        mockEq.mockReturnValue({ select: mockSelect, single: mockSingle });
        mockSelect.mockReturnValue({ eq: mockEq, single: mockSingle });
        mockInsert
          .mockReturnValueOnce({ select: mockSelect })
          .mockResolvedValueOnce({ error: null });
        mockOrder.mockResolvedValueOnce({ data: [{ ...createdInst, performers: [{ id: 'new-sip', performer_id: 'perf-1', position: 0, booking_status: 'pending' }] }], error: null });
        mockEq.mockReturnValueOnce({ single: mockSingle }).mockReturnValueOnce({ order: mockOrder });

        const res = await showsService.duplicateShowInstance('inst-src', '2026-12-17T20:00:00Z');
        expect(res.error).toBeNull();
        expect(res.data?.id).toBe('inst-dup');
        expect(mockInsert).toHaveBeenNthCalledWith(
          2,
          [
            expect.objectContaining({
              show_instance_id: 'inst-dup',
              performer_id: 'perf-1',
              booking_status: 'pending',
              payment_status: 'unpaid',
              performance_time: '7m',
            }),
          ]
        );
      });
    });

    describe('Show address, call_time_offset_minutes, and To Book performers', () => {
      it('updateShow passes address and call_time_offset_minutes to update', async () => {
        const updatedShow = createMockShow({
          id: 'show-1',
          address: '123 Main St',
          call_time_offset_minutes: 30,
        });
        mockSingle.mockResolvedValueOnce({ data: updatedShow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockEq.mockReturnValue({ select: mockSelect });
        mockUpdate.mockReturnValue({ eq: mockEq });

        const result = await showsService.updateShow('show-1', {
          address: '123 Main St',
          call_time_offset_minutes: 30,
        });

        expect(mockFrom).toHaveBeenCalledWith('shows');
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            address: '123 Main St',
            call_time_offset_minutes: 30,
          })
        );
        expect(mockEq).toHaveBeenCalledWith('id', 'show-1');
        expect(result).toEqual({ data: updatedShow, error: null });
      });

      it('getToBookPerformers queries show_to_book_performers ordered by position and created_at', async () => {
        const mockRows = [
          {
            id: 'tb-1',
            show_id: 'show-1',
            performer_id: 'perf-1',
            position: 0,
            created_by: 'user-456',
            created_at: '2026-12-06T00:00:00Z',
            performer_profile: {
              id: 'perf-1',
              user_id: 'user-1',
              stage_name: 'Alice',
              bio: 'Comedian',
              specialties: ['Standup'],
              profile_image_url: 'https://example.com/a.jpg',
            },
          },
        ];

        mockOrder
          .mockReturnValueOnce({ order: mockOrder })
          .mockResolvedValueOnce({ data: mockRows, error: null });
        mockEq.mockReturnValue({ order: mockOrder });
        mockSelect.mockReturnValue({ eq: mockEq });

        const result = await showsService.getToBookPerformers('show-1');

        expect(mockFrom).toHaveBeenCalledWith('show_to_book_performers');
        expect(mockSelect).toHaveBeenCalledWith(
          '*, performer_profile:performer_profiles(id, user_id, stage_name, bio, specialties, profile_image_url)'
        );
        expect(mockEq).toHaveBeenCalledWith('show_id', 'show-1');
        expect(mockOrder).toHaveBeenNthCalledWith(1, 'position', { ascending: true });
        expect(mockOrder).toHaveBeenNthCalledWith(2, 'created_at', { ascending: true });
        expect(result).toEqual({ data: mockRows, error: null });
      });

      it('addToBookPerformer inserts row with current user and returns joined row', async () => {
        const insertedRow = {
          id: 'tb-1',
          show_id: 'show-1',
          performer_id: 'perf-1',
          position: 0,
          created_by: 'user-456',
          created_at: '2026-12-06T00:00:00Z',
          performer_profile: {
            id: 'perf-1',
            user_id: 'user-1',
            stage_name: 'Alice',
            specialties: [],
          },
        };

        mockSingle.mockResolvedValueOnce({ data: insertedRow, error: null });
        mockSelect.mockReturnValue({ single: mockSingle });
        mockInsert.mockReturnValue({ select: mockSelect });

        const result = await showsService.addToBookPerformer('show-1', 'perf-1', 0);

        expect(mockSupabase.auth.getUser).toHaveBeenCalled();
        expect(mockFrom).toHaveBeenCalledWith('show_to_book_performers');
        expect(mockInsert).toHaveBeenCalledWith({
          show_id: 'show-1',
          performer_id: 'perf-1',
          position: 0,
          created_by: 'user-456',
        });
        expect(mockSelect).toHaveBeenCalledWith(
          '*, performer_profile:performer_profiles(id, user_id, stage_name, bio, specialties, profile_image_url)'
        );
        expect(result).toEqual({ data: insertedRow, error: null });
      });

      it('removeToBookPerformer deletes from show_to_book_performers by id', async () => {
        mockEq.mockResolvedValueOnce({ error: null });
        mockDelete.mockReturnValue({ eq: mockEq });

        const result = await showsService.removeToBookPerformer('tb-1');

        expect(mockFrom).toHaveBeenCalledWith('show_to_book_performers');
        expect(mockDelete).toHaveBeenCalled();
        expect(mockEq).toHaveBeenCalledWith('id', 'tb-1');
        expect(result).toEqual({ error: null });
      });

      it('reorderToBookPerformers updates positions and returns null error on success', async () => {
        mockEq.mockResolvedValue({ error: null });
        mockUpdate.mockReturnValue({ eq: mockEq });

        const result = await showsService.reorderToBookPerformers([
          { id: 'tb-1', position: 1 },
          { id: 'tb-2', position: 0 },
        ]);

        expect(mockFrom).toHaveBeenCalledWith('show_to_book_performers');
        expect(mockUpdate).toHaveBeenCalledWith({ position: 1 });
        expect(mockUpdate).toHaveBeenCalledWith({ position: 0 });
        expect(mockEq).toHaveBeenCalledWith('id', 'tb-1');
        expect(mockEq).toHaveBeenCalledWith('id', 'tb-2');
        expect(result).toEqual({ error: null });
      });

      it('reorderToBookPerformers returns first error when an update fails', async () => {
        const dbErr = { message: 'Update failed' };
        mockEq
          .mockResolvedValueOnce({ error: null })
          .mockResolvedValueOnce({ error: dbErr });
        mockUpdate.mockReturnValue({ eq: mockEq });

        const result = await showsService.reorderToBookPerformers([
          { id: 'tb-1', position: 1 },
          { id: 'tb-2', position: 0 },
        ]);

        expect(result).toEqual({ error: dbErr });
      });
    });
  });
});

