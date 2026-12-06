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

jest.mock('~/services/shows-service', () => {
  const actual = jest.requireActual('~/services/shows-service');
  return {
    ...actual,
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
  };
});

jest.mock('~/contexts/supabase-auth-context', () => ({
  useAuth: () => ({ user: { id: 'u1' }, isAuthenticated: true, isLoading: false }),
}));

jest.mock('~/contexts/role-context', () => ({
  useRole: () => ({ isAdmin: false }),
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

describe('ManageShow User Interactions (Time Edit, Backup Promote, Roster Drawer)', () => {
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
    mockShows.getShowInstancesWithPerformers.mockResolvedValue({
      data: [
        {
          id: 'inst-1',
          show_id: 'show-1',
          created_by: 'u1',
          show_date: '2026-01-06T20:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performers: [
            {
              id: 'sip-1',
              show_instance_id: 'inst-1',
              performer_id: 'p-1',
              position: 0,
              performance_role: null,
              booking_status: 'confirmed',
              payment_currency: 'USD',
              payment_status: 'unpaid',
              performance_time: '10m',
              invited_at: '2026-01-01T00:00:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              performer_profile: { id: 'p-1', user_id: '', stage_name: 'Claire Sundbye', specialties: [] },
            },
            {
              id: 'sip-backup',
              show_instance_id: 'inst-1',
              performer_id: 'p-2',
              position: 1,
              performance_role: 'backup',
              booking_status: 'pending',
              payment_currency: 'USD',
              payment_status: 'unpaid',
              performance_time: '10m',
              invited_at: '2026-01-01T00:00:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              performer_profile: { id: 'p-2', user_id: '', stage_name: 'Luis Arrevalo', specialties: [] },
            },
          ],
        },
      ],
      error: null,
    });
    mockShows.getOrgBookingHistory.mockResolvedValue({
      data: [
        {
          id: 'sip-1',
          show_instance_id: 'inst-1',
          performer_id: 'p-1',
          booking_status: 'confirmed',
          performance_role: null,
          show_id: 'show-1',
          show_date: '2026-01-06T20:00:00Z',
        },
      ],
      error: null,
    });
    mockPerformers.listAllPerformers.mockResolvedValue({
      data: [
        {
          id: 'p-1',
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
          id: 'p-2',
          userId: null,
          stageName: 'Luis Arrevalo',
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
  });

  it('persists inline stage time updates, promotes backups, and opens Roster & Stats drawer', async () => {
    const user = userEvent.setup();
    mockShows.updateShowInstancePerformer.mockResolvedValue({ data: {} as any, error: null });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Edit stage time inline
    await user.click(screen.getByRole('button', { name: /Stage time 10m/i }));
    const timeInput = screen.getByLabelText(/Edit stage time for Claire Sundbye/i);
    await user.clear(timeInput);
    await user.type(timeInput, '15{Enter}');

    await waitFor(() => {
      expect(mockShows.updateShowInstancePerformer).toHaveBeenCalledWith('sip-1', {
        performance_time: '15m',
      });
    });

    // Promote backup
    await user.click(screen.getByRole('button', { name: /Promote Luis Arrevalo to lineup/i }));
    await waitFor(() => {
      expect(mockShows.updateShowInstancePerformer).toHaveBeenCalledWith('sip-backup', {
        performance_role: null,
        booking_status: 'pending',
        position: 1,
      });
    });

    // Open Roster & Stats drawer
    await user.click(screen.getByRole('button', { name: /Roster & Stats/i }));
    expect(await screen.findByText(/All Org Shows/i)).toBeInTheDocument();
  });

  it('removes a lineup slot, adds a backup, logs confirmation contact, and deletes a show date', async () => {
    const user = userEvent.setup();
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    mockShows.removePerformerFromShowInstance.mockResolvedValue({ error: null });
    mockShows.addPerformerToShowInstance.mockResolvedValue({
      data: {
        id: 'sip-backup-2',
        show_instance_id: 'inst-1',
        performer_id: 'p-3',
        position: 2,
        performance_role: 'backup',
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
    mockPerformers.findOrCreatePerformerByName.mockResolvedValue({
      data: {
        id: 'p-3',
        userId: null,
        stageName: 'Victor Carlesi',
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
    mockContacts.sendConfirmationRequest.mockResolvedValue({
      data: {
        id: 'cl-1',
        show_instance_id: 'inst-1',
        performer_id: 'p-1',
        contacted_by: 'u1',
        contact_type: 'email',
        message_type: 'confirmation_request',
        created_at: '2026-01-02T00:00:00Z',
      },
      error: null,
    });
    mockShows.deleteShowInstance.mockResolvedValue({ error: null });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Log confirmation contact
    await user.click(screen.getByRole('button', { name: /Log confirmation sent/i }));
    await waitFor(() => {
      expect(mockContacts.sendConfirmationRequest).toHaveBeenCalledWith('inst-1', 'p-1');
    });

    // Add backup performer
    await user.click(screen.getByRole('button', { name: /\+ Add backup/i }));
    await user.type(screen.getByPlaceholderText('Add backup performer...'), 'Victor Carlesi{Enter}');
    await waitFor(() => {
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          show_instance_id: 'inst-1',
          performer_id: 'p-3',
          performance_role: 'backup',
        })
      );
    });

    // Remove lineup slot
    await user.click(screen.getByRole('button', { name: /Remove Claire Sundbye from lineup/i }));
    await waitFor(() => {
      expect(mockShows.removePerformerFromShowInstance).toHaveBeenCalledWith('sip-1');
    });

    // Delete show date
    await user.click(screen.getByTestId('delete-instance-button-inst-1'));
    await waitFor(() => {
      expect(mockShows.deleteShowInstance).toHaveBeenCalledWith('inst-1');
    });
  });

  it('replaces an existing slot performer and reorders slots with Alt+ArrowDown', async () => {
    const user = userEvent.setup();
    mockShows.getShowInstancesWithPerformers.mockResolvedValueOnce({
      data: [
        {
          id: 'inst-1',
          show_id: 'show-1',
          created_by: 'u1',
          show_date: '2026-01-06T20:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performers: [
            {
              id: 'sip-1',
              show_instance_id: 'inst-1',
              performer_id: 'p-1',
              position: 0,
              performance_role: null,
              booking_status: 'confirmed',
              payment_currency: 'USD',
              payment_status: 'unpaid',
              performance_time: '10m',
              invited_at: '2026-01-01T00:00:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              performer_profile: { id: 'p-1', user_id: '', stage_name: 'Claire Sundbye', specialties: [] },
            },
            {
              id: 'sip-2',
              show_instance_id: 'inst-1',
              performer_id: 'p-2',
              position: 1,
              performance_role: null,
              booking_status: 'pending',
              payment_currency: 'USD',
              payment_status: 'unpaid',
              performance_time: '10m',
              invited_at: '2026-01-01T00:00:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              performer_profile: { id: 'p-2', user_id: '', stage_name: 'Luis Arrevalo', specialties: [] },
            },
          ],
        },
      ],
      error: null,
    });
    mockShows.reorderShowInstancePerformers.mockResolvedValue({ error: null });
    mockShows.updateShowInstancePerformer.mockResolvedValue({ data: {} as any, error: null });
    mockPerformers.findOrCreatePerformerByName.mockResolvedValue({
      data: {
        id: 'p-9',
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
      error: null,
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Keyboard reorder Alt+ArrowDown on slot 0
    const cell0 = screen.getByTestId('lineup-slot-cell-0');
    cell0.focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');

    await waitFor(() => {
      expect(mockShows.reorderShowInstancePerformers).toHaveBeenCalledWith([
        { id: 'sip-2', position: 0 },
        { id: 'sip-1', position: 1 },
      ]);
    });

    // Replace performer in slot
    await user.click(screen.getByRole('button', { name: 'Claire Sundbye' }));
    const input = screen.getByPlaceholderText('Type performer name...');
    await user.clear(input);
    await user.type(input, 'Tony Castro{Enter}');

    await waitFor(() => {
      expect(mockShows.updateShowInstancePerformer).toHaveBeenCalledWith('sip-1', {
        performer_id: 'p-9',
      });
    });
  });

  it('rolls back time edit, remove, promote, and add when Supabase returns an error', async () => {
    const user = userEvent.setup();
    mockShows.updateShowInstancePerformer.mockResolvedValue({
      data: null,
      error: { message: 'Update failed' },
    });
    mockShows.removePerformerFromShowInstance.mockResolvedValue({
      error: { message: 'Remove failed' },
    });
    mockShows.addPerformerToShowInstance.mockResolvedValue({
      data: null,
      error: { message: 'Add failed' },
    });
    mockPerformers.findOrCreatePerformerByName.mockResolvedValue({
      data: {
        id: 'p-fail',
        userId: null,
        stageName: 'Fail Comic',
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

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Time edit rollback
    await user.click(screen.getByRole('button', { name: /Stage time 10m/i }));
    const timeInput = screen.getByLabelText(/Edit stage time for Claire Sundbye/i);
    await user.clear(timeInput);
    await user.type(timeInput, '20{Enter}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Update failed');
    expect(screen.getByRole('button', { name: /Stage time 10m/i })).toBeInTheDocument();

    // Remove rollback
    await user.click(screen.getByRole('button', { name: /Remove Claire Sundbye from lineup/i }));
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Remove failed');
    expect(screen.getByText('Claire Sundbye')).toBeInTheDocument();

    // Promote backup rollback
    await user.click(screen.getByRole('button', { name: /Promote Luis Arrevalo to lineup/i }));
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Update failed');
    expect(screen.getByRole('button', { name: /Promote Luis Arrevalo to lineup/i })).toBeInTheDocument();

    // Add performer rollback
    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Fail Comic{Enter}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Add failed');
    expect(screen.queryByText('Fail Comic')).not.toBeInTheDocument();

    // Add backup rollback
    await user.click(screen.getByRole('button', { name: /\+ Add backup/i }));
    await user.type(screen.getByPlaceholderText('Add backup performer...'), 'Fail Comic{Enter}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Add failed');
  });
});
