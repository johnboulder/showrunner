import { ContactLogService } from '../contact-log-service';
import type { CreateContactLogData } from '../contact-log-service';

const mockSelect = jest.fn();
const mockInsert = jest.fn();
const mockEq = jest.fn();
const mockOrder = jest.fn();
const mockSingle = jest.fn();

const mockSupabase = {
  from: jest.fn(() => ({
    select: mockSelect,
    insert: mockInsert,
  })),
  auth: {
    getUser: jest.fn(),
  },
};

// Chain helpers
mockSelect.mockReturnValue({ eq: mockEq, order: mockOrder });
mockInsert.mockReturnValue({ select: mockSelect });
mockEq.mockReturnValue({ eq: mockEq, order: mockOrder, data: null, error: null });
mockOrder.mockReturnValue({ eq: mockEq, data: null, error: null });
mockSingle.mockReturnValue({ data: null, error: null });

describe('ContactLogService', () => {
  let service: ContactLogService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ContactLogService(mockSupabase as any);
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
    });
    // Reset chain
    mockSelect.mockReturnValue({ eq: mockEq, order: mockOrder, single: mockSingle });
    mockInsert.mockReturnValue({ select: mockSelect });
    mockEq.mockReturnValue({ eq: mockEq, order: mockOrder, data: null, error: null });
    mockOrder.mockReturnValue({ eq: mockEq, data: null, error: null });
    mockSingle.mockReturnValue({ data: null, error: null });
  });

  describe('createContactLog', () => {
    const contactData: CreateContactLogData = {
      show_instance_id: 'si-1',
      performer_id: 'perf-1',
      contact_type: 'email',
      message_type: 'confirmation_request',
      notes: 'Sent confirmation email',
    };

    it('should create a contact log entry', async () => {
      const mockLog = { id: 'log-1', ...contactData, contacted_by: 'user-1', created_at: '2026-01-01T00:00:00Z' };
      mockSingle.mockReturnValue({ data: mockLog, error: null });

      const result = await service.createContactLog(contactData);

      expect(mockSupabase.from).toHaveBeenCalledWith('performer_contact_log');
      expect(mockInsert).toHaveBeenCalledWith({
        ...contactData,
        contacted_by: 'user-1',
      });
      expect(result.data).toEqual(mockLog);
      expect(result.error).toBeNull();
    });

    it('should return error when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null } });

      const result = await service.createContactLog(contactData);

      expect(result.data).toBeNull();
      expect(result.error).toEqual({ message: 'User not authenticated' });
    });

    it('should return error on database failure', async () => {
      const dbError = { message: 'Database error' };
      mockSingle.mockReturnValue({ data: null, error: dbError });

      const result = await service.createContactLog(contactData);

      expect(result.data).toBeNull();
      expect(result.error).toEqual(dbError);
    });
  });

  describe('getContactLogs', () => {
    it('should get contact logs for a performer on a show instance', async () => {
      const mockLogs = [
        { id: 'log-1', show_instance_id: 'si-1', performer_id: 'perf-1', contact_type: 'email', created_at: '2026-01-02T00:00:00Z' },
        { id: 'log-2', show_instance_id: 'si-1', performer_id: 'perf-1', contact_type: 'sms', created_at: '2026-01-01T00:00:00Z' },
      ];
      mockOrder.mockReturnValue({ data: mockLogs, error: null });

      const result = await service.getContactLogs('si-1', 'perf-1');

      expect(mockSupabase.from).toHaveBeenCalledWith('performer_contact_log');
      expect(mockSelect).toHaveBeenCalledWith('*');
      expect(mockEq).toHaveBeenCalledWith('show_instance_id', 'si-1');
      expect(mockEq).toHaveBeenCalledWith('performer_id', 'perf-1');
      expect(result.data).toEqual(mockLogs);
      expect(result.error).toBeNull();
    });

    it('should return error on database failure', async () => {
      const dbError = { message: 'Query failed' };
      mockOrder.mockReturnValue({ data: null, error: dbError });

      const result = await service.getContactLogs('si-1', 'perf-1');

      expect(result.data).toBeNull();
      expect(result.error).toEqual(dbError);
    });
  });

  describe('getContactSummaries', () => {
    it('should get contact summaries for all performers on a show instance', async () => {
      const mockLogs = [
        { id: 'log-1', show_instance_id: 'si-1', performer_id: 'perf-1', contact_type: 'email', message_type: 'confirmation_request', created_at: '2026-01-02T00:00:00Z' },
        { id: 'log-2', show_instance_id: 'si-1', performer_id: 'perf-1', contact_type: 'sms', message_type: 'reminder', created_at: '2026-01-01T00:00:00Z' },
        { id: 'log-3', show_instance_id: 'si-1', performer_id: 'perf-2', contact_type: 'phone', message_type: 'general', created_at: '2026-01-03T00:00:00Z' },
      ];
      mockOrder.mockReturnValue({ data: mockLogs, error: null });

      const result = await service.getContactSummaries('si-1');

      expect(mockSupabase.from).toHaveBeenCalledWith('performer_contact_log');
      expect(mockEq).toHaveBeenCalledWith('show_instance_id', 'si-1');
      expect(result.data).toHaveLength(2);

      const perf1Summary = result.data!.find(s => s.performer_id === 'perf-1');
      expect(perf1Summary).toEqual({
        performer_id: 'perf-1',
        show_instance_id: 'si-1',
        last_contacted_at: '2026-01-02T00:00:00Z',
        last_contact_type: 'email',
        last_message_type: 'confirmation_request',
        total_contacts: 2,
      });

      const perf2Summary = result.data!.find(s => s.performer_id === 'perf-2');
      expect(perf2Summary).toEqual({
        performer_id: 'perf-2',
        show_instance_id: 'si-1',
        last_contacted_at: '2026-01-03T00:00:00Z',
        last_contact_type: 'phone',
        last_message_type: 'general',
        total_contacts: 1,
      });
    });

    it('should return empty array when no contact logs exist', async () => {
      mockOrder.mockReturnValue({ data: [], error: null });

      const result = await service.getContactSummaries('si-1');

      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
    });

    it('should return error on database failure', async () => {
      const dbError = { message: 'Query failed' };
      mockOrder.mockReturnValue({ data: null, error: dbError });

      const result = await service.getContactSummaries('si-1');

      expect(result.data).toBeNull();
      expect(result.error).toEqual(dbError);
    });
  });

  describe('sendConfirmationRequest', () => {
    it('should create a contact log with confirmation_request type', async () => {
      const mockLog = {
        id: 'log-1',
        show_instance_id: 'si-1',
        performer_id: 'perf-1',
        contacted_by: 'user-1',
        contact_type: 'email',
        message_type: 'confirmation_request',
        created_at: '2026-01-01T00:00:00Z',
      };
      mockSingle.mockReturnValue({ data: mockLog, error: null });

      const result = await service.sendConfirmationRequest('si-1', 'perf-1');

      expect(mockInsert).toHaveBeenCalledWith({
        show_instance_id: 'si-1',
        performer_id: 'perf-1',
        contacted_by: 'user-1',
        contact_type: 'email',
        message_type: 'confirmation_request',
      });
      expect(result.data).toEqual(mockLog);
      expect(result.error).toBeNull();
    });

    it('should return error when user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null } });

      const result = await service.sendConfirmationRequest('si-1', 'perf-1');

      expect(result.data).toBeNull();
      expect(result.error).toEqual({ message: 'User not authenticated' });
    });
  });
});
