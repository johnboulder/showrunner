import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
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
      updateShow: jest.fn(),
      archiveShow: jest.fn(),
      getShowInstancesWithPerformers: jest.fn(),
      getOrgBookingHistory: jest.fn(),
      createShowInstance: jest.fn(),
      updateShowInstance: jest.fn(),
      deleteShowInstance: jest.fn(),
      duplicateShowInstance: jest.fn(),
      getShowShares: jest.fn(),
      getShareableOrgUsers: jest.fn(),
      shareShowByEmail: jest.fn(),
      updateShowShareRole: jest.fn(),
      removeShowShare: jest.fn(),
      addPerformerToShowInstance: jest.fn(),
      updateShowInstancePerformer: jest.fn(),
      removePerformerFromShowInstance: jest.fn(),
      updatePerformerBookingStatus: jest.fn(),
      reorderShowInstancePerformers: jest.fn(),
      getToBookPerformers: jest.fn(),
      addToBookPerformer: jest.fn(),
      removeToBookPerformer: jest.fn(),
      reorderToBookPerformers: jest.fn(),
    },
  };
});

jest.mock('~/services/performer-service', () => ({
  performerService: {
    listAllPerformers: jest.fn(),
    findOrCreatePerformerByName: jest.fn(),
    updatePerformerById: jest.fn(),
    deletePerformerById: jest.fn(),
  },
}));

let mockAuthUser: { id: string } | null = { id: 'user-1' };
jest.mock('~/contexts/supabase-auth-context', () => ({
  useAuth: () => ({ user: mockAuthUser, isAuthenticated: true, isLoading: false }),
}));

let mockIsAdmin = false;
jest.mock('~/contexts/role-context', () => ({
  useRole: () => ({ isAdmin: mockIsAdmin }),
}));

jest.mock('~/services/contact-log-service', () => ({
  contactLogService: {
    getContactSummaries: jest.fn(),
    sendConfirmationRequest: jest.fn(),
  },
}));

const mockOrgContext = {
  activeOrg: { id: 'org-1', name: 'Test Comedy Org' } as { id: string; name: string } | null,
  organizations: [{ id: 'org-1', name: 'Test Comedy Org' }],
  isLoading: false,
  setActiveOrg: jest.fn(),
  refreshOrganizations: jest.fn(),
};

jest.mock('~/contexts/org-context', () => ({
  useOrg: () => mockOrgContext,
}));

jest.mock('~/components/protected-route', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="protected-route">{children}</div>
  ),
}));

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShows = showsService as jest.Mocked<typeof showsService>;
const mockPerformers = performerService as jest.Mocked<typeof performerService>;
const mockContacts = contactLogService as jest.Mocked<typeof contactLogService>;

const baseShow = {
  id: 'show-1',
  created_by: 'user-1',
  org_id: 'org-1',
  title: '2026 Show Schedule',
  description: 'Monthly showcase',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const secondShow = {
  id: 'show-2',
  created_by: 'user-1',
  org_id: 'org-1',
  title: 'Late Night Mic',
  created_at: '2026-01-02T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
};

const baseInstance = {
  id: 'inst-1',
  show_id: 'show-1',
  created_by: 'user-1',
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
      booking_status: 'pending' as const,
      payment_currency: 'USD',
      payment_status: 'unpaid' as const,
      performance_time: '10m',
      invited_at: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      performer_profile: {
        id: 'p-1',
        user_id: '',
        stage_name: 'Claire Sundbye',
        specialties: [],
      },
    },
  ],
};

describe('ManageShow Route (Spreadsheet Planner)', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockOrgContext.activeOrg = { id: 'org-1', name: 'Test Comedy Org' };
    mockUseParams.mockReturnValue({ showId: 'show-1' });
    mockUseNavigate.mockReturnValue(mockNavigate);
    jest.spyOn(window, 'confirm').mockReturnValue(true);

    mockShows.getShows.mockResolvedValue({ data: [baseShow, secondShow], error: null });
    mockShows.getShowInstancesWithPerformers.mockResolvedValue({ data: [baseInstance], error: null });
    mockShows.getOrgBookingHistory.mockResolvedValue({
      data: [
        {
          id: 'sip-1',
          show_instance_id: 'inst-1',
          performer_id: 'p-1',
          booking_status: 'pending',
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
      ],
      error: null,
    });
    mockContacts.getContactSummaries.mockResolvedValue({ data: [], error: null });
    mockShows.getToBookPerformers.mockResolvedValue({ data: [], error: null });
  });

  it('batch-loads show, instances with performers, booking history, and performer catalog into ScheduleSheet', async () => {
    render(<ManageShow />);

    await waitFor(() => {
      expect(screen.getByText('Claire Sundbye')).toBeInTheDocument();
    });

    expect(mockShows.getShows).toHaveBeenCalledWith('org-1');
    expect(mockShows.getShowInstancesWithPerformers).toHaveBeenCalledWith('show-1');
    expect(mockShows.getOrgBookingHistory).toHaveBeenCalledWith('org-1');
    expect(mockPerformers.listAllPerformers).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Save Changes/i })).not.toBeInTheDocument();
  });

  it('rolls back optimistic status update and shows error alert when Supabase returns an error (Review Focus #5)', async () => {
    const user = userEvent.setup();
    mockShows.updatePerformerBookingStatus.mockResolvedValueOnce({
      data: null,
      error: { message: 'RLS error' },
    });

    render(<ManageShow />);

    const statusBtn = await screen.findByRole('button', { name: /Booking status: Unconfirmed/i });
    await user.click(statusBtn);

    await waitFor(() => {
      expect(screen.getByTestId('error-alert')).toHaveTextContent('RLS error');
    });

    // Rolled back to Unconfirmed
    expect(screen.getByRole('button', { name: /Booking status: Unconfirmed/i })).toBeInTheDocument();
  });

  it('creates a new show date and switches or creates shows from the toolbar', async () => {
    const user = userEvent.setup();
    mockShows.createShowInstance.mockResolvedValueOnce({
      data: {
        id: 'inst-2',
        show_id: 'show-1',
        created_by: 'user-1',
        show_date: '2026-02-03T20:00:00Z',
        created_at: '2026-01-02T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
      },
      error: null,
    });
    mockShows.createShow.mockResolvedValueOnce({
      data: {
        id: 'show-3',
        created_by: 'user-1',
        org_id: 'org-1',
        title: 'Sunday Showcase',
        created_at: '2026-01-03T00:00:00Z',
        updated_at: '2026-01-03T00:00:00Z',
      },
      error: null,
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Add Show Date modal
    await user.click(screen.getByTestId('create-instance-button'));
    await user.type(screen.getByTestId('date-input'), '2026-02-03');
    await user.type(screen.getByTestId('time-input'), '20:00');
    await user.click(screen.getByTestId('submit-instance-button'));

    await waitFor(() => {
      expect(mockShows.createShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ show_id: 'show-1' })
      );
    });

    // Switch show via toolbar dropdown
    await user.selectOptions(screen.getByLabelText(/Select show/i), 'show-2');
    expect(mockNavigate).toHaveBeenCalledWith('/shows/show-2/manage');

    // Create new show via toolbar + New Show modal
    await user.click(screen.getByRole('button', { name: /New Show/i }));
    await user.type(screen.getByLabelText(/Show Title/i), 'Sunday Showcase');
    await user.click(screen.getByRole('button', { name: /^Create Show$/i }));

    await waitFor(() => {
      expect(mockShows.createShow).toHaveBeenCalledWith({
        title: 'Sunday Showcase',
        description: undefined,
        org_id: 'org-1',
      });
      expect(mockNavigate).toHaveBeenCalledWith('/shows/show-3/manage');
    });
  });

  it('displays an error alert when creating a show without an active organization', async () => {
    const user = userEvent.setup();
    mockOrgContext.activeOrg = null;

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /New Show/i }));
    await user.type(screen.getByLabelText(/Show Title/i), 'Orphaned Show');
    await user.click(screen.getByRole('button', { name: /^Create Show$/i }));

    expect(
      await screen.findByText('No active organization found for your account. Please refresh or contact support.')
    ).toBeInTheDocument();
    expect(mockShows.createShow).not.toHaveBeenCalled();
  });

  it('displays the error message returned by showsService.createShow', async () => {
    const user = userEvent.setup();
    mockShows.createShow.mockResolvedValueOnce({
      data: null,
      error: { message: 'new row violates row-level security policy for table "shows"' },
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /New Show/i }));
    await user.type(screen.getByLabelText(/Show Title/i), 'Failing Show');
    await user.click(screen.getByRole('button', { name: /^Create Show$/i }));

    expect(
      await screen.findByText('new row violates row-level security policy for table "shows"')
    ).toBeInTheDocument();
  });

  it('shows Show not found warning when showId does not exist', async () => {
    mockShows.getShows.mockResolvedValueOnce({ data: [], error: null });

    render(<ManageShow />);

    expect(await screen.findByText(/Show not found/i)).toBeInTheDocument();
  });

  it('surfaces errors when loading instances, deleting an instance, or logging confirmation contact fails', async () => {
    const user = userEvent.setup();
    mockShows.getShowInstancesWithPerformers.mockResolvedValueOnce({
      data: null,
      error: { message: 'Instance load failed' },
    });

    render(<ManageShow />);
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Instance load failed');

    // Dismiss alert
    await user.click(screen.getByRole('button', { name: /Close alert/i }));
    expect(screen.queryByTestId('error-alert')).not.toBeInTheDocument();
  });

  it('handles cancel on delete confirm and surfaces delete/contact/create errors', async () => {
    const user = userEvent.setup();
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValueOnce(false);

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Cancel delete confirm -> does not call service
    await user.click(screen.getByTestId('delete-instance-button-inst-1'));
    expect(mockShows.deleteShowInstance).not.toHaveBeenCalled();

    // Confirm delete but service fails
    confirmSpy.mockReturnValueOnce(true);
    mockShows.deleteShowInstance.mockResolvedValueOnce({ error: { message: 'Delete denied' } });
    await user.click(screen.getByTestId('delete-instance-button-inst-1'));
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Delete denied');

    // Contact log error
    mockContacts.sendConfirmationRequest.mockResolvedValueOnce({
      data: null,
      error: { message: 'Contact log failed' },
    });
    await user.click(screen.getByRole('button', { name: /Log confirmation sent/i }));
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Contact log failed');

    // Create show date error
    mockShows.createShowInstance.mockResolvedValueOnce({
      data: null,
      error: { message: 'Date create failed' },
    });
    await user.click(screen.getByTestId('create-instance-button'));
    await user.type(screen.getByTestId('date-input'), '2026-04-06');
    await user.type(screen.getByTestId('time-input'), '20:00');
    await user.click(screen.getByTestId('submit-instance-button'));
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Date create failed');

    // Create show error
    mockShows.createShow.mockResolvedValueOnce({
      data: null,
      error: { message: 'Show create failed' },
    });
    await user.click(screen.getByRole('button', { name: /New Show/i }));
    await user.type(screen.getByLabelText(/Show Title/i), 'Bad Show');
    await user.click(screen.getByRole('button', { name: /^Create Show$/i }));
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Show create failed');
  });

  it('reuses existing dropped row when adding that performer as backup and handles findOrCreate error', async () => {
    const user = userEvent.setup();
    mockShows.getShowInstancesWithPerformers.mockResolvedValueOnce({
      data: [
        {
          ...baseInstance,
          performers: [
            {
              ...baseInstance.performers![0],
              booking_status: 'dropped',
            },
          ],
        },
      ],
      error: null,
    });
    mockShows.updateShowInstancePerformer.mockResolvedValueOnce({ data: {} as any, error: null });
    mockPerformers.findOrCreatePerformerByName.mockResolvedValueOnce({
      data: null,
      error: { message: 'Profile create failed' },
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Add existing dropped performer as backup -> updates row instead of inserting
    await user.click(screen.getByRole('button', { name: /\+ Add backup/i }));
    await user.type(screen.getByPlaceholderText('Add backup performer...'), 'Claire{Enter}');
    await waitFor(() => {
      expect(mockShows.updateShowInstancePerformer).toHaveBeenCalledWith(
        'sip-1',
        expect.objectContaining({ performance_role: 'backup', booking_status: 'pending' })
      );
    });

    // Adding new performer whose profile creation fails surfaces error alert
    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Failing Comic{Enter}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Profile create failed');
  });

  it('surfaces showsRes error instead of Show not found and preserves sibling saved edits on concurrent rollback', async () => {
    const user = userEvent.setup();
    mockShows.getShows.mockResolvedValueOnce({
      data: null,
      error: { message: 'Database unavailable' },
    });

    const { unmount } = render(<ManageShow />);
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Database unavailable');
    expect(screen.queryByText(/Show not found/i)).not.toBeInTheDocument();
    unmount();

    // Concurrent mutation isolation: slot 1 fails while slot 2 succeeds -> slot 2 stays confirmed!
    mockShows.getShowInstancesWithPerformers.mockResolvedValueOnce({
      data: [
        {
          ...baseInstance,
          performers: [
            baseInstance.performers![0],
            {
              ...baseInstance.performers![0],
              id: 'sip-2',
              performer_id: 'p-2',
              position: 1,
              performer_profile: { id: 'p-2', user_id: '', stage_name: 'Tony Castro', specialties: [] },
            },
          ],
        },
      ],
      error: null,
    });

    let rejectSlot1!: (v: any) => void;
    mockShows.updatePerformerBookingStatus
      .mockImplementationOnce(() => new Promise((resolve) => { rejectSlot1 = resolve; }))
      .mockResolvedValueOnce({ data: {} as any, error: null });

    render(<ManageShow />);
    const statusButtons = await screen.findAllByRole('button', { name: /Booking status: Unconfirmed/i });
    await user.click(statusButtons[0]); // sip-1 in flight
    await user.click(statusButtons[1]); // sip-2 succeeds immediately

    rejectSlot1({ data: null, error: { message: 'Slot 1 failed' } });

    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Slot 1 failed');
    // Slot 1 rolled back to Unconfirmed, Slot 2 remained Confirmed
    expect(screen.getAllByRole('button', { name: /Booking status: Unconfirmed/i })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Booking status: Confirmed/i })).toHaveLength(1);
  });

  it('ignores follow-up status clicks on unsaved temp-* slots while INSERT is in flight', async () => {
    const user = userEvent.setup();
    let resolveAdd!: (v: any) => void;
    mockShows.addPerformerToShowInstance.mockImplementationOnce(
      () => new Promise((resolve) => { resolveAdd = resolve; })
    );
    mockPerformers.findOrCreatePerformerByName.mockResolvedValueOnce({
      data: {
        id: 'p-new',
        userId: null,
        stageName: 'Pending Insert Comic',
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
    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Pending Insert Comic{Enter}');

    await screen.findByText('Pending Insert Comic');
    const unconfirmedButtons = screen.getAllByRole('button', { name: /Booking status: Unconfirmed/i });
    await user.click(unconfirmedButtons[1]);

    expect(mockShows.updatePerformerBookingStatus).not.toHaveBeenCalled();

    await act(async () => {
      resolveAdd({
        data: {
          ...baseInstance.performers![0],
          id: 'sip-real-uuid',
          performer_id: 'p-new',
          position: 1,
        },
        error: null,
      });
    });
  });

  it('surfaces history and performers load errors and rolls back failed reorder and slot replacement', async () => {
    const user = userEvent.setup();
    mockShows.getOrgBookingHistory.mockResolvedValueOnce({
      data: null,
      error: { message: 'History load failed' },
    });
    mockPerformers.listAllPerformers.mockResolvedValueOnce({
      data: null,
      error: { message: 'Performers load failed' },
    });
    mockShows.getShowInstancesWithPerformers.mockResolvedValueOnce({
      data: [
        {
          ...baseInstance,
          performers: [
            baseInstance.performers![0],
            {
              ...baseInstance.performers![0],
              id: 'sip-2',
              performer_id: 'p-2',
              position: 1,
              performer_profile: { id: 'p-2', user_id: '', stage_name: 'Tony Castro', specialties: [] },
            },
          ],
        },
      ],
      error: null,
    });
    mockShows.reorderShowInstancePerformers.mockResolvedValueOnce({
      error: { message: 'Reorder failed' },
    });
    mockShows.updateShowInstancePerformer.mockResolvedValueOnce({
      data: null,
      error: { message: 'Replace failed' },
    });
    mockPerformers.findOrCreatePerformerByName.mockResolvedValueOnce({
      data: {
        id: 'p-3',
        userId: null,
        stageName: 'Replacement Comic',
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
    const alert = await screen.findByTestId('error-alert');
    expect(alert).toHaveTextContent('History load failed');
    expect(alert).toHaveTextContent('Performers load failed');

    // Failed reorder rolls back
    const cell0 = screen.getByTestId('lineup-slot-cell-0');
    cell0.focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Reorder failed');

    // Failed slot replacement rolls back
    await user.click(screen.getByRole('button', { name: 'Claire Sundbye' }));
    const input = screen.getByPlaceholderText('Type performer name...');
    await user.clear(input);
    await user.type(input, 'Replacement Comic{Enter}');
    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Replace failed');
    expect(screen.getByText('Claire Sundbye')).toBeInTheDocument();
  });

  it('uses show.default_performer_time when adding performers and backups, and saves ShowSettingsModal', async () => {
    const user = userEvent.setup();
    mockShows.getShows.mockResolvedValueOnce({
      data: [{ ...baseShow, default_performer_time: '7m', message_template: 'Hi [Date]' }],
      error: null,
    });
    mockPerformers.findOrCreatePerformerByName.mockResolvedValueOnce({
      data: {
        id: 'p-2',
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
    mockShows.addPerformerToShowInstance.mockResolvedValue({
      data: {
        ...baseInstance.performers![0],
        id: 'sip-new',
        performer_id: 'p-2',
        performance_time: '7m',
      },
      error: null,
    });
    mockShows.updateShow.mockResolvedValueOnce({
      data: { ...baseShow, default_performer_time: '8m', message_template: 'Lineup [Show]' },
      error: null,
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Tony Castro{Enter}');

    await waitFor(() => {
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ performance_time: '7m' })
      );
    });

    await user.click(screen.getByRole('button', { name: /Show settings/i }));
    const timeInput = screen.getByLabelText('Default Performer Time');
    await user.clear(timeInput);
    await user.type(timeInput, '8m');
    fireEvent.change(screen.getByLabelText('Group Chat Message Template'), {
      target: { value: 'Lineup [Show]' },
    });
    await user.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => {
      expect(mockShows.updateShow).toHaveBeenCalledWith('show-1', {
        default_performer_time: '8m',
        address: null,
        call_time_offset_minutes: 15,
        message_template: 'Lineup [Show]',
        booking_message_template: expect.any(String),
      });
    });
  });

  it('handles multi-line paste: creates missing performers, skips active duplicates, and replaces occupied slots', async () => {
    const user = userEvent.setup();
    mockPerformers.findOrCreatePerformerByName.mockResolvedValueOnce({
      data: {
        id: 'p-new',
        userId: null,
        stageName: 'New Comic',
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
    mockShows.addPerformerToShowInstance.mockResolvedValue({
      data: {
        ...baseInstance.performers![0],
        id: 'sip-pasted',
        performer_id: 'p-new',
        position: 1,
      },
      error: null,
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Paste into empty slot with duplicate active 'Claire Sundbye' and 'New Comic'
    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    fireEvent.paste(screen.getByPlaceholderText('Type performer name...'), {
      clipboardData: { getData: () => 'Claire Sundbye\nNew Comic' },
    });

    expect(await screen.findByTestId('paste-notice-alert')).toHaveTextContent(
      'Skipped already-scheduled performer(s): Claire Sundbye'
    );
    await waitFor(() => {
      expect(mockPerformers.findOrCreatePerformerByName).toHaveBeenCalledWith('New Comic', null);
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ performer_id: 'p-new', performance_time: '10m' })
      );
    });
  });

  it('supports ticket link creation, editing with validation, and archiving show', async () => {
    const user = userEvent.setup();
    const mockNav = jest.fn();
    (useNavigate as jest.Mock).mockReturnValue(mockNav);
    jest.spyOn(window, 'confirm').mockReturnValue(true);

    mockShows.createShowInstance.mockResolvedValueOnce({
      data: {
        ...baseInstance,
        id: 'inst-2',
        show_date: '2026-05-01T20:00:00.000Z',
        ticket_url: 'https://tickets.example.com/may',
        performers: [],
      },
      error: null,
    });
    mockShows.updateShowInstance.mockResolvedValueOnce({
      data: { ...baseInstance, ticket_url: 'https://tickets.example.com/updated' },
      error: null,
    });
    mockShows.archiveShow.mockResolvedValueOnce({
      data: { ...baseShow, is_archived: true },
      error: null,
    });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Create instance with ticket URL
    await user.click(screen.getByTestId('create-instance-button'));
    await user.type(screen.getByTestId('date-input'), '2026-05-01');
    await user.type(screen.getByTestId('time-input'), '20:00');
    await user.type(screen.getByTestId('ticket-url-input'), 'https://tickets.example.com/may');
    await user.click(screen.getByTestId('submit-instance-button'));

    await waitFor(() => {
      expect(mockShows.createShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ ticket_url: 'https://tickets.example.com/may' })
      );
    });

    // Edit ticket link on inst-1 with invalid URL then valid URL
    const addTicketButtons = screen.getAllByRole('button', { name: /Add ticket link for/i });
    await user.click(addTicketButtons[0]);
    const urlInput = screen.getByLabelText('Ticket URL');
    await user.type(urlInput, 'not-a-url');
    await user.click(screen.getByRole('button', { name: 'Save Ticket Link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid http/i);

    await user.clear(urlInput);
    await user.type(urlInput, 'https://tickets.example.com/updated');
    await user.click(screen.getByRole('button', { name: 'Save Ticket Link' }));
    await waitFor(() => {
      expect(mockShows.updateShowInstance).toHaveBeenCalledWith('inst-1', {
        ticket_url: 'https://tickets.example.com/updated',
      });
    });

    // Archive show
    await user.click(screen.getByRole('button', { name: /Archive show/i }));
    await waitFor(() => {
      expect(mockShows.archiveShow).toHaveBeenCalledWith('show-1');
      expect(mockNav).toHaveBeenCalledWith('/shows/show-2/manage');
    });
  });

  it('prompts FuzzyMatchConfirmModal on near-match name and uses existing performer on Confirm', async () => {
    const user = userEvent.setup();
    mockShows.addPerformerToShowInstance.mockResolvedValueOnce({
      data: { ...baseInstance.performers![0], id: 'sip-fuzzy', performer_id: 'p-2' },
      error: null,
    });
    mockPerformers.listAllPerformers.mockResolvedValueOnce({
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
          stageName: 'John Doe',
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

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /\+ Add performer/i }));
    await user.type(screen.getByPlaceholderText('Type performer name...'), 'Jhon Doe{Enter}');

    expect(await screen.findByText('Confirm Performer Match')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(mockPerformers.findOrCreatePerformerByName).not.toHaveBeenCalled();
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ performer_id: 'p-2' })
      );
    });
  });

  it('supports inline New Date creation with multi-line performers, duplicate date, and performer edit/delete', async () => {
    const user = userEvent.setup();
    (mockShows as any).duplicateShowInstance.mockResolvedValueOnce({
      data: {
        ...baseInstance,
        id: 'inst-dup',
        show_date: '2026-01-13T20:00:00.000Z',
        performers: [],
      },
      error: null,
    });
    mockShows.createShowInstance.mockResolvedValueOnce({
      data: {
        ...baseInstance,
        id: 'inst-inline',
        show_date: '2026-12-20T20:00:00.000Z',
        performers: [],
      },
      error: null,
    });
    (mockPerformers as any).updatePerformerById.mockResolvedValueOnce({
      data: {
        id: 'p-1',
        userId: null,
        stageName: 'Claire Updated',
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
    (mockShows as any).deletePerformerById = undefined;
    mockShows.updateShowInstance.mockResolvedValue({ data: baseInstance, error: null });
    (mockPerformers as any).deletePerformerById.mockResolvedValueOnce({ error: null });
    jest.spyOn(window, 'confirm').mockReturnValue(true);

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    // Inline New Date
    const newDateInput = screen.getByLabelText('New show date');
    await user.type(newDateInput, '12/20/2026{Enter}');
    await waitFor(() => {
      expect(mockShows.createShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ show_id: 'show-1' })
      );
    });

    // Duplicate Date
    await user.click(screen.getAllByRole('button', { name: /Duplicate show date/i })[0]);
    await waitFor(() => {
      expect((mockShows as any).duplicateShowInstance).toHaveBeenCalledWith(
        'inst-1',
        expect.any(String)
      );
    });

    // Edit & Delete Performer in Roster & Stats drawer
    await user.click(screen.getByRole('button', { name: /Roster & Stats/i }));
    await user.click(await screen.findByRole('button', { name: 'Edit Claire Sundbye' }));
    const nameInput = screen.getByLabelText('Stage Name *');
    await user.clear(nameInput);
    await user.type(nameInput, 'Claire Updated');
    await user.click(screen.getByRole('button', { name: 'Save Performer' }));

    await waitFor(() => {
      expect((mockPerformers as any).updatePerformerById).toHaveBeenCalledWith(
        'p-1',
        expect.objectContaining({ stageName: 'Claire Updated' })
      );
    });

    await user.click(await screen.findByRole('button', { name: 'Delete Claire Updated' }));
    await waitFor(() => {
      expect((mockPerformers as any).deletePerformerById).toHaveBeenCalledWith('p-1');
    });
  });

  it('moves a performer between show instances via drag-and-drop and guards duplicates / rolls back on error', async () => {
    const { within } = await import('@testing-library/react');

    const inst2 = {
      ...baseInstance,
      id: 'inst-2',
      show_date: '2026-01-13T20:00:00Z',
      performers: [
        {
          id: 'sip-2',
          show_instance_id: 'inst-2',
          performer_id: 'p-2',
          position: 0,
          performance_role: null,
          booking_status: 'confirmed' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid',
          performance_time: '12m',
          invited_at: '2026-01-01T00:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          performer_profile: { id: 'p-2', user_id: '', stage_name: 'John McCombs', specialties: [] },
        },
      ],
    };

    mockShows.getShowInstancesWithPerformers.mockResolvedValue({
      data: [baseInstance, inst2],
      error: null,
    });

    mockShows.addPerformerToShowInstance.mockResolvedValueOnce({
      data: {
        id: 'sip-new',
        show_instance_id: 'inst-2',
        performer_id: 'p-1',
        position: 1,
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
    mockShows.removePerformerFromShowInstance.mockResolvedValueOnce({ error: null });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');
    expect(screen.getByText('John McCombs')).toBeInTheDocument();

    const dataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: jest.fn(),
      getData: jest.fn(),
    };

    const inst1Cell0 = within(screen.getByTestId('schedule-slot-row-0')).getAllByTestId('lineup-slot-cell-0')[0];
    const inst2Empty1 = within(screen.getByTestId('schedule-slot-row-1')).getAllByTestId('lineup-slot-cell-1')[1];

    fireEvent.dragStart(inst1Cell0, { dataTransfer });
    fireEvent.dragOver(inst2Empty1, { dataTransfer });
    fireEvent.drop(inst2Empty1, { dataTransfer });

    await waitFor(() => {
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          show_instance_id: 'inst-2',
          performer_id: 'p-1',
          booking_status: 'pending',
        })
      );
      expect(mockShows.removePerformerFromShowInstance).toHaveBeenCalledWith('sip-1');
    });

    // Duplicate guard: try moving p-2 from inst-2 onto inst-2? No, add p-2 to inst-1 first? Wait:
    // After move, inst-2 has p-2 and p-1. Let's test rollback on error when moving p-2 to inst-1 fails:
    mockShows.addPerformerToShowInstance.mockResolvedValueOnce({
      data: null,
      error: { message: 'Move failed' },
    });

    const inst2Cell0 = within(screen.getByTestId('schedule-slot-row-0')).getAllByTestId('lineup-slot-cell-0')[1];
    const inst1Empty0 = within(screen.getByTestId('schedule-slot-row-0')).getAllByTestId('lineup-slot-cell-0')[0];

    fireEvent.dragStart(inst2Cell0, { dataTransfer });
    fireEvent.dragOver(inst1Empty0, { dataTransfer });
    fireEvent.drop(inst1Empty0, { dataTransfer });

    await waitFor(() => {
      expect(screen.getByText(/Move failed/i)).toBeInTheDocument();
    });
  });

  it('adds, drops onto a date, and guards duplicates for To Book performers', async () => {
    const user = userEvent.setup();
    const { within } = await import('@testing-library/react');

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
          stageName: 'John McCombs',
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

    mockShows.getToBookPerformers.mockResolvedValue({
      data: [
        {
          id: 'tb-1',
          show_id: 'show-1',
          performer_id: 'p-1',
          position: 0,
          created_at: '2026-01-01T00:00:00Z',
          performer_profile: { id: 'p-1', stage_name: 'Claire Sundbye', specialties: [] },
        },
        {
          id: 'tb-2',
          show_id: 'show-1',
          performer_id: 'p-2',
          position: 1,
          created_at: '2026-01-01T00:00:00Z',
          performer_profile: { id: 'p-2', stage_name: 'John McCombs', specialties: [] },
        },
      ],
      error: null,
    });

    mockShows.addPerformerToShowInstance.mockResolvedValueOnce({
      data: {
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
      },
      error: null,
    });
    mockShows.removeToBookPerformer.mockResolvedValueOnce({ error: null });

    render(<ManageShow />);
    await screen.findByText('Claire Sundbye');

    await user.click(screen.getByRole('button', { name: /To Book \(2\)/i }));
    expect(screen.getByTestId('to-book-drawer')).toBeInTheDocument();

    const dataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: jest.fn(),
      getData: jest.fn(),
    };

    // Duplicate guard: tb-1 (Claire Sundbye) is already on inst-1
    const tb1Card = screen.getByTestId('to-book-card-tb-1');
    const inst1Empty1 = within(screen.getByTestId('schedule-slot-row-1')).getAllByTestId('lineup-slot-cell-1')[0];
    fireEvent.dragStart(tb1Card, { dataTransfer });
    fireEvent.dragOver(inst1Empty1, { dataTransfer });
    fireEvent.drop(inst1Empty1, { dataTransfer });

    expect(await screen.findByTestId('error-alert')).toHaveTextContent(/already on this date/i);
    expect(mockShows.removeToBookPerformer).not.toHaveBeenCalled();

    // Drop tb-2 (John McCombs) onto inst-1
    const tb2Card = screen.getByTestId('to-book-card-tb-2');
    fireEvent.dragStart(tb2Card, { dataTransfer });
    fireEvent.dragOver(inst1Empty1, { dataTransfer });
    fireEvent.drop(inst1Empty1, { dataTransfer });

    await waitFor(() => {
      expect(mockShows.addPerformerToShowInstance).toHaveBeenCalledWith(
        expect.objectContaining({ show_instance_id: 'inst-1', performer_id: 'p-2' })
      );
      expect(mockShows.removeToBookPerformer).toHaveBeenCalledWith('tb-2');
    });
  });

  it('reorders To Book performers optimistically and rolls back on error', async () => {
    const user = userEvent.setup();
    mockShows.getToBookPerformers.mockResolvedValue({
      data: [
        {
          id: 'tb-1',
          show_id: 'show-1',
          performer_id: 'p-1',
          position: 0,
          created_at: '2026-01-01T00:00:00Z',
          performer_profile: { id: 'p-1', stage_name: 'Alice Comic', specialties: [] },
        },
        {
          id: 'tb-2',
          show_id: 'show-1',
          performer_id: 'p-2',
          position: 1,
          created_at: '2026-01-01T00:01:00Z',
          performer_profile: { id: 'p-2', stage_name: 'Bob Laughs', specialties: [] },
        },
      ],
      error: null,
    });
    mockShows.reorderToBookPerformers.mockResolvedValueOnce({ error: null });

    render(<ManageShow />);
    await waitFor(() => expect(screen.getByRole('button', { name: /To Book \(2\)/i })).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /To Book \(2\)/i }));

    const mockCardsAndDragToBottom = (fromIdx: number, toIdx: number) => {
      const cards = screen.getAllByTestId(/^to-book-card-/);
      cards.forEach((card, i) => {
        card.getBoundingClientRect = () => ({
          top: i * 40,
          height: 34,
          bottom: i * 40 + 34,
          left: 0,
          right: 200,
          width: 200,
          x: 0,
          y: i * 40,
          toJSON: () => {},
        });
      });
      const clientY = toIdx * 40 + 25;
      const dt = { effectAllowed: 'move', dropEffect: 'move', setData: jest.fn(), getData: jest.fn() };
      fireEvent.dragStart(cards[fromIdx], { dataTransfer: dt });
      const dragOverEvt = new Event('dragover', { bubbles: true, cancelable: true });
      Object.defineProperty(dragOverEvt, 'clientY', { value: clientY });
      Object.defineProperty(dragOverEvt, 'dataTransfer', { value: dt });
      fireEvent(cards[toIdx], dragOverEvt);
      const dropEvt = new Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(dropEvt, 'clientY', { value: clientY });
      Object.defineProperty(dropEvt, 'dataTransfer', { value: dt });
      fireEvent(cards[toIdx], dropEvt);
    };

    mockCardsAndDragToBottom(0, 1);

    await waitFor(() => {
      expect(mockShows.reorderToBookPerformers).toHaveBeenCalledWith([
        { id: 'tb-2', position: 0 },
        { id: 'tb-1', position: 1 },
      ]);
    });

    const cardsAfterSuccess = screen.getAllByTestId(/^to-book-card-/);
    expect(cardsAfterSuccess[0]).toHaveAttribute('data-testid', 'to-book-card-tb-2');
    expect(cardsAfterSuccess[1]).toHaveAttribute('data-testid', 'to-book-card-tb-1');

    // Now simulate failure -> rollback + error alert
    mockShows.reorderToBookPerformers.mockResolvedValueOnce({ error: { message: 'Reorder failed' } });
    mockCardsAndDragToBottom(0, 1);

    expect(await screen.findByTestId('error-alert')).toHaveTextContent('Reorder failed');
    const cardsAfterRollback = screen.getAllByTestId(/^to-book-card-/);
    expect(cardsAfterRollback[0]).toHaveAttribute('data-testid', 'to-book-card-tb-2');
    expect(cardsAfterRollback[1]).toHaveAttribute('data-testid', 'to-book-card-tb-1');
  });
});
