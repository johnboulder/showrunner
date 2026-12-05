import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useParams, useNavigate } from 'react-router';
import ManageShow from '../manage-shows';
import { showsService } from '~/services/shows-service';
import { performerService } from '~/services/performer-service';
import { contactLogService } from '~/services/contact-log-service';

jest.mock('react-router', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn(),
}));

jest.mock('~/services/shows-service', () => ({
  showsService: {
    getShows: jest.fn(),
    createShow: jest.fn(),
    getShowInstancesWithPerformers: jest.fn(),
    getOrgBookingHistory: jest.fn(),
    createShowInstance: jest.fn(),
    deleteShowInstance: jest.fn(),
    addPerformerToShowInstance: jest.fn(),
    updateShowInstancePerformer: jest.fn(),
    removePerformerFromShowInstance: jest.fn(),
    updatePerformerBookingStatus: jest.fn(),
    reorderShowInstancePerformers: jest.fn(),
  },
}));

jest.mock('~/services/performer-service', () => ({
  performerService: {
    listAllPerformers: jest.fn(),
    findOrCreatePerformerByName: jest.fn(),
  },
}));

jest.mock('~/services/contact-log-service', () => ({
  contactLogService: {
    getContactSummaries: jest.fn(),
    sendConfirmationRequest: jest.fn(),
  },
}));

jest.mock('~/contexts/org-context', () => ({
  useOrg: () => ({
    activeOrg: { id: 'org-1', name: 'Test Org' },
    organizations: [{ id: 'org-1', name: 'Test Org' }],
    isLoading: false,
    setActiveOrg: jest.fn(),
    refreshOrganizations: jest.fn(),
  }),
}));

jest.mock('~/components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShows = showsService as jest.Mocked<typeof showsService>;
const mockPerformers = performerService as jest.Mocked<typeof performerService>;
const mockContacts = contactLogService as jest.Mocked<typeof contactLogService>;

describe('ManageShow Performer Integration (Collisions & New Performers)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseParams.mockReturnValue({ showId: 'show-1' });
    mockUseNavigate.mockReturnValue(jest.fn());
    mockContacts.getContactSummaries.mockResolvedValue({ data: [], error: null });

    mockShows.getShows.mockResolvedValue({
      data: [
        {
          id: 'show-1',
          created_by: 'u1',
          org_id: 'org-1',
          title: 'Monthly Show',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
      ],
      error: null,
    });
  });

  it('creates a new performer profile via findOrCreatePerformerByName and adds them with 10m default time', async () => {
    const user = userEvent.setup();
    mockShows.getShowInstancesWithPerformers.mockResolvedValue({
      data: [
        {
          id: 'inst-1',
          show_id: 'show-1',
          created_by: 'u1',
          show_date: '2026-01-06T20:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performers: [],
        },
      ],
      error: null,
    });
    mockShows.getOrgBookingHistory.mockResolvedValue({ data: [], error: null });
    mockPerformers.listAllPerformers.mockResolvedValue({ data: [], error: null });
    mockPerformers.findOrCreatePerformerByName.mockResolvedValueOnce({
      data: {
        id: 'p-new',
        userId: null,
        stageName: 'Sam Dicke',
        specialties: [],
        experienceLevel: 'beginner',
        currency: 'USD',
        availabilityStatus: 'available',
        location: {},
        socialLinks: {},
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
      error: null,
    });
    mockShows.addPerformerToShowInstance.mockResolvedValueOnce({
      data: {
        id: 'sip-new',
        show_instance_id: 'inst-1',
        performer_id: 'p-new',
        position: 0,
        performance_role: null,
        booking_status: 'pending',
        payment_currency: 'USD',
        payment_status: 'unpaid',
        performance_time: '10m',
        invited_at: '2026-01-01T00:00:00Z',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      error: null,
    });

    render(<ManageShow />);
    const addBtn = await screen.findByRole('button', { name: /\+ Add performer/i });
    await user.click(addBtn);
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Sam Dicke{Enter}');

    await waitFor(() => {
      expect(mockPerformers.findOrCreatePerformerByName).toHaveBeenCalledWith('Sam Dicke', null);
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          show_instance_id: 'inst-1',
          performer_id: 'p-new',
          position: 0,
          booking_status: 'pending',
          performance_time: '10m',
        })
      );
    });

    expect(screen.getByText('Sam Dicke')).toBeInTheDocument();
    expect(screen.getByText('1×')).toBeInTheDocument();
  });

  it('updates existing Dropped row in-place instead of inserting duplicate when re-selecting dropped performer on same date (Review Focus #2)', async () => {
    const user = userEvent.setup();
    mockShows.getShowInstancesWithPerformers.mockResolvedValue({
      data: [
        {
          id: 'inst-1',
          show_id: 'show-1',
          created_by: 'u1',
          show_date: '2026-02-03T20:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performers: [
            {
              id: 'sip-dropped',
              show_instance_id: 'inst-1',
              performer_id: 'p-jarrell',
              position: 0,
              performance_role: null,
              booking_status: 'dropped',
              payment_currency: 'USD',
              payment_status: 'unpaid',
              performance_time: '15m',
              invited_at: '2026-01-01T00:00:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              performer_profile: {
                id: 'p-jarrell',
                user_id: '',
                stage_name: 'Jarrell Scott Barnes',
                specialties: [],
              },
            },
          ],
        },
      ],
      error: null,
    });
    mockShows.getOrgBookingHistory.mockResolvedValue({ data: [], error: null });
    mockPerformers.listAllPerformers.mockResolvedValue({
      data: [
        {
          id: 'p-jarrell',
          userId: null,
          stageName: 'Jarrell Scott Barnes',
          specialties: [],
          experienceLevel: 'beginner',
          currency: 'USD',
          availabilityStatus: 'available',
          location: {},
          socialLinks: {},
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      error: null,
    });
    mockShows.updateShowInstancePerformer.mockResolvedValueOnce({
      data: {
        id: 'sip-dropped',
        show_instance_id: 'inst-1',
        performer_id: 'p-jarrell',
        position: 1,
        performance_role: null,
        booking_status: 'pending',
        payment_currency: 'USD',
        payment_status: 'unpaid',
        performance_time: '15m',
        invited_at: '2026-01-01T00:00:00Z',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      error: null,
    });

    render(<ManageShow />);
    const addBtn = await screen.findByRole('button', { name: /\+ Add performer/i });
    await user.click(addBtn);
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Jarrell{Enter}');

    await waitFor(() => {
      expect(mockShows.updateShowInstancePerformer).toHaveBeenCalledWith('sip-dropped', {
        booking_status: 'pending',
        performance_role: null,
        position: 1,
        performance_time: '15m',
      });
    });
    expect(mockShows.addPerformerToShowInstance).not.toHaveBeenCalled();
  });

  it('resets booking_status to pending when replacing a dropped slot performer inline', async () => {
    const user = userEvent.setup();
    mockShows.getShowInstancesWithPerformers.mockResolvedValue({
      data: [
        {
          id: 'inst-1',
          show_id: 'show-1',
          created_by: 'u1',
          show_date: '2026-02-03T20:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performers: [
            {
              id: 'sip-dropped',
              show_instance_id: 'inst-1',
              performer_id: 'p-jarrell',
              position: 0,
              performance_role: null,
              booking_status: 'dropped',
              payment_currency: 'USD',
              payment_status: 'unpaid',
              performance_time: '15m',
              invited_at: '2026-01-01T00:00:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              performer_profile: {
                id: 'p-jarrell',
                user_id: '',
                stage_name: 'Jarrell Scott Barnes',
                specialties: [],
              },
            },
          ],
        },
      ],
      error: null,
    });
    mockShows.getOrgBookingHistory.mockResolvedValue({ data: [], error: null });
    mockPerformers.listAllPerformers.mockResolvedValue({
      data: [
        {
          id: 'p-tony',
          userId: null,
          stageName: 'Tony Castro',
          specialties: [],
          experienceLevel: 'beginner',
          currency: 'USD',
          availabilityStatus: 'available',
          location: {},
          socialLinks: {},
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      error: null,
    });
    mockShows.updateShowInstancePerformer.mockResolvedValueOnce({ data: {} as any, error: null });

    render(<ManageShow />);
    await user.click(await screen.findByRole('button', { name: 'Jarrell Scott Barnes' }));
    const input = screen.getByPlaceholderText('Type performer name...');
    await user.clear(input);
    await user.type(input, 'Tony{Enter}');

    await waitFor(() => {
      expect(mockShows.updateShowInstancePerformer).toHaveBeenCalledWith('sip-dropped', {
        performer_id: 'p-tony',
        booking_status: 'pending',
      });
    });
  });

  it('rolls back failed reuse of dropped performer and reloads when two-step replace+reuse partially fails', async () => {
    const user = userEvent.setup();
    const droppedInstance = {
      id: 'inst-1',
      show_id: 'show-1',
      created_by: 'u1',
      show_date: '2026-02-03T20:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      performers: [
        {
          id: 'sip-active',
          show_instance_id: 'inst-1',
          performer_id: 'p-claire',
          position: 0,
          performance_role: null,
          booking_status: 'confirmed' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          performance_time: '10m',
          invited_at: '2026-01-01T00:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performer_profile: { id: 'p-claire', user_id: '', stage_name: 'Claire Sundbye', specialties: [] },
        },
        {
          id: 'sip-dropped',
          show_instance_id: 'inst-1',
          performer_id: 'p-jarrell',
          position: 1,
          performance_role: null,
          booking_status: 'dropped' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          performance_time: '15m',
          invited_at: '2026-01-01T00:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performer_profile: { id: 'p-jarrell', user_id: '', stage_name: 'Jarrell Scott Barnes', specialties: [] },
        },
      ],
    };
    mockShows.getShowInstancesWithPerformers.mockResolvedValue({
      data: [droppedInstance],
      error: null,
    });
    mockShows.getOrgBookingHistory.mockResolvedValue({
      data: [
        {
          id: 'sip-dropped',
          show_instance_id: 'inst-1',
          performer_id: 'p-jarrell',
          booking_status: 'dropped',
          performance_role: null,
          show_id: 'show-1',
          show_date: '2026-02-03T20:00:00Z',
        },
      ],
      error: null,
    });
    mockPerformers.listAllPerformers.mockResolvedValue({
      data: [
        {
          id: 'p-claire',
          userId: null,
          stageName: 'Claire Sundbye',
          specialties: [],
          experienceLevel: 'beginner',
          currency: 'USD',
          availabilityStatus: 'available',
          location: {},
          socialLinks: {},
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
        },
        {
          id: 'p-jarrell',
          userId: null,
          stageName: 'Jarrell Scott Barnes',
          specialties: [],
          experienceLevel: 'beginner',
          currency: 'USD',
          availabilityStatus: 'available',
          location: {},
          socialLinks: {},
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      error: null,
    });

    // Case 1: failed reuse in empty slot rolls back
    mockShows.updateShowInstancePerformer.mockResolvedValueOnce({
      data: null,
      error: { message: 'Reuse update failed' },
    });

    render(<ManageShow />);
    await user.click(await screen.findByRole('button', { name: /\+ Add performer/i }));
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Jarrell{Enter}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Reuse update failed');

    // Case 2: replacing active Claire with dropped Jarrell where delete succeeds and update fails -> triggers reload
    mockShows.removePerformerFromShowInstance.mockResolvedValueOnce({ error: null });
    mockShows.updateShowInstancePerformer.mockResolvedValueOnce({
      data: null,
      error: { message: 'Step 2 failed' },
    });

    await user.click(screen.getByRole('button', { name: 'Claire Sundbye' }));
    const input = screen.getByPlaceholderText('Type performer name...');
    await user.clear(input);
    await user.type(input, 'Jarrell{Enter}');

    await waitFor(() => {
      expect(mockShows.removePerformerFromShowInstance).toHaveBeenCalledWith('sip-active');
      expect(mockShows.getShowInstancesWithPerformers.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });
});
