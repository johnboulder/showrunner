import React from 'react';
import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useParams, useNavigate} from 'react-router';
import ManageShow from '../manage-shows';
import {showsService} from '~/services/shows-service';
import {performerService} from '~/services/performer-service';

// Mock the router hooks
jest.mock('react-router', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn()
}));

// Mock the shows service
jest.mock('~/services/shows-service');

// Mock the performer service
jest.mock('~/services/performer-service');

// Mock the contact log service
jest.mock('~/services/contact-log-service', () => ({
  contactLogService: {
    getContactSummaries: jest.fn().mockResolvedValue({ data: [], error: null }),
    sendConfirmationRequest: jest.fn(),
  }
}));

// Mock the config - must be done before defining stable mocks
jest.mock('~/config/supabase', () => ({
  supabase: {auth: {}, from: jest.fn()},
  authHelpers: {} as any
}));

// Mock auth context
jest.mock('~/contexts/supabase-auth-context', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'test@example.com' },
    session: { access_token: 'test-token' },
    isLoading: false
  }),
  SupabaseAuthProvider: ({ children }: any) => children
}));

// Mock role context
jest.mock('~/contexts/role-context', () => ({
  useRole: () => ({
    role: 'user',
    isAdmin: false,
    isLoading: false
  }),
  RoleProvider: ({ children }: any) => children
}));

// Mock ProtectedRoute
jest.mock('~/components/protected-route', () => ({
  ProtectedRoute: ({children}: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
}));

// Don't mock ShowInstanceCard or EditableList - use real components for user interactions

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShowsService = showsService as jest.Mocked<typeof showsService>;
const mockPerformerService = performerService as jest.Mocked<typeof performerService>;

describe('ManageShow - User Event Integration Tests', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseParams.mockReturnValue({showId: 'test-show-id'});
    mockUseNavigate.mockReturnValue(mockNavigate);

    // Default successful service mocks
    mockShowsService.getShows.mockResolvedValue({
      data: [{
        id: 'test-show-id',
        created_by: 'user-1',
        title: 'Test Show',
        description: 'A test show for testing',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });

    mockShowsService.getShowInstances.mockResolvedValue({
      data: [{
        id: 'instance-1',
        show_id: 'test-show-id',
        created_by: 'user-1',
        show_date: '2023-12-25T19:00:00.000Z',
        notes: 'Christmas show',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });

    mockShowsService.getShowInstancePerformers.mockResolvedValue({
      data: [],
      error: null
    });

    mockShowsService.deleteShowInstance.mockResolvedValue({error: null});
  });

  describe('Adding Performers', () => {
    it('should add a performer using real user interactions', async () => {
      const user = userEvent.setup();

      mockPerformerService.findOrCreatePerformerByName.mockResolvedValue({
        data: {id: 'new-perf-id', stageName: 'John Doe', userId: 'user-1', specialties: []},
        error: null
      });

      mockShowsService.getShowInstancePerformers.mockReset();
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({data: [], error: null}) // Initial load
        .mockResolvedValueOnce({data: [], error: null}) // Fetch for save
        .mockResolvedValueOnce({ // Reload after save
          data: [{
            id: 'new-perf-instance-id',
            show_instance_id: 'instance-1',
            performer_id: 'new-perf-id',
            position: 0,
            booking_status: 'pending' as const,
            payment_currency: 'USD',
            payment_status: 'unpaid' as const,
            invited_at: '2023-01-01T00:00:00.000Z',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z',
            notes: 'John Doe'
          }],
          error: null
        });

      mockShowsService.addPerformerToShowInstance.mockResolvedValue({
        data: {
          id: 'new-perf-instance-id',
          show_instance_id: 'instance-1',
          performer_id: 'new-perf-id',
          position: 0,
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: 'John Doe'
        },
        error: null
      });

      render(<ManageShow/>);

      // Wait for the page to load
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Look for the "+ Add item" button
      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      // Type in the performer name
      const input = screen.getByRole('textbox');
      expect(input).toHaveValue('');
      await user.type(input, 'John Doe');
      await user.keyboard('{Enter}');

      // Wait for "Save Changes" button
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());

      // Click save
      await user.click(screen.getByTestId('save-changes-button'));

      // Verify the performer service was called
      await waitFor(() => {
        expect(mockPerformerService.findOrCreatePerformerByName).toHaveBeenCalledWith('John Doe');
      });

      // Verify the show service was called
      await waitFor(() => {
        expect(mockShowsService.addPerformerToShowInstance).toHaveBeenCalledWith({
          show_instance_id: 'instance-1',
          performer_id: 'new-perf-id',
          position: 0,
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          performance_time: '8m',
        });
      });
    });

    it('should add multiple performers', async () => {
      const user = userEvent.setup();

      mockPerformerService.findOrCreatePerformerByName
        .mockResolvedValueOnce({
          data: {id: 'perf-1', stageName: 'Performer One', userId: 'user-1', specialties: []},
          error: null
        })
        .mockResolvedValueOnce({
          data: {id: 'perf-2', stageName: 'Performer Two', userId: 'user-1', specialties: []},
          error: null
        });

      mockShowsService.addPerformerToShowInstance.mockResolvedValue({
        data: {
          id: 'new-id',
          show_instance_id: 'instance-1',
          performer_id: 'perf-1',
          position: 0,
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: 'Test'
        },
        error: null
      });

      // Reset and setup getShowInstancePerformers for this test
      mockShowsService.getShowInstancePerformers.mockReset();
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({data: [], error: null}) // Initial load
        .mockResolvedValueOnce({data: [], error: null}) // Fetch for save
        .mockResolvedValueOnce({
          data: [
            {
              id: 'perf1-id',
              show_instance_id: 'instance-1',
              performer_id: 'perf-1',
              position: 0,
              booking_status: 'pending' as const,
              payment_currency: 'USD',
              payment_status: 'unpaid' as const,
              invited_at: '2023-01-01T00:00:00.000Z',
              created_at: '2023-01-01T00:00:00.000Z',
              updated_at: '2023-01-01T00:00:00.000Z',
              notes: 'Performer One'
            },
            {
              id: 'perf2-id',
              show_instance_id: 'instance-1',
              performer_id: 'perf-2',
              position: 1,
              booking_status: 'pending' as const,
              payment_currency: 'USD',
              payment_status: 'unpaid' as const,
              invited_at: '2023-01-01T00:00:00.000Z',
              created_at: '2023-01-01T00:00:00.000Z',
              updated_at: '2023-01-01T00:00:00.000Z',
              notes: 'Performer Two'
            }
          ],
          error: null
        }); // Reload after save

      render(<ManageShow/>);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Add first performer
      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const firstInput = screen.getByRole('textbox');
      await user.clear(firstInput);
      await user.type(firstInput, 'Performer One');
      await user.keyboard('{Enter}');

      // Add second performer
      await waitFor(() => expect(screen.getByTestId('add-item-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('add-item-button'));

      const inputs = screen.getAllByRole('textbox');
      const secondInput = inputs[inputs.length - 1];
      await user.clear(secondInput);
      await user.type(secondInput, 'Performer Two');
      await user.keyboard('{Enter}');

      // Verify both are visible
      await waitFor(() => {
        expect(screen.getByText('Performer One')).toBeInTheDocument();
        expect(screen.getByText('Performer Two')).toBeInTheDocument();
      });

      // Verify Save Changes button appears
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
    });

    it('should add a second performer when one already exists in the DB', async () => {
      // Scenario: Alice is already saved on the instance. User adds Bob.
      // Expected: only Bob goes through findOrCreate + add; Alice is untouched and not removed.
      const user = userEvent.setup();

      const alicePerformer = {
        id: 'sip-alice',
        show_instance_id: 'instance-1',
        performer_id: 'alice-id',
        position: 0,
        booking_status: 'pending' as const,
        payment_currency: 'USD',
        payment_status: 'unpaid' as const,
        invited_at: '2023-01-01T00:00:00.000Z',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z',
        performer_profile: {
          id: 'alice-id',
          user_id: 'alice-user-id',
          stage_name: 'Alice Wonder',
          bio: undefined,
          specialties: [] as string[],
          hourly_rate: undefined,
          profile_image_url: undefined,
        },
      };

      // Reset mocks whose Once-queues may be polluted by the previous test
      // ('should add multiple performers' sets two unconsumed mockResolvedValueOnce
      // on findOrCreatePerformerByName since it never clicks save).
      // jest.clearAllMocks() only clears call counts, not the Once queue.
      mockPerformerService.findOrCreatePerformerByName.mockReset();
      mockShowsService.addPerformerToShowInstance.mockReset();

      mockPerformerService.findOrCreatePerformerByName.mockResolvedValue({
        data: { id: 'bob-id', stageName: 'Bob Builder', userId: 'user-1', specialties: [] },
        error: null,
      });

      mockShowsService.addPerformerToShowInstance.mockResolvedValue({
        data: {
          id: 'sip-bob',
          show_instance_id: 'instance-1',
          performer_id: 'bob-id',
          position: 1,
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
        },
        error: null,
      });

      mockShowsService.removePerformerFromShowInstance.mockResolvedValue({ error: null });

      mockShowsService.getShowInstancePerformers.mockReset();
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({ data: [alicePerformer], error: null }) // initial load
        .mockResolvedValueOnce({ data: [alicePerformer], error: null }) // fetchForSave
        .mockResolvedValueOnce({                                        // reload after save
          data: [
            alicePerformer,
            {
              id: 'sip-bob',
              show_instance_id: 'instance-1',
              performer_id: 'bob-id',
              position: 1,
              booking_status: 'pending' as const,
              payment_currency: 'USD',
              payment_status: 'unpaid' as const,
              invited_at: '2023-01-01T00:00:00.000Z',
              created_at: '2023-01-01T00:00:00.000Z',
              updated_at: '2023-01-01T00:00:00.000Z',
              performer_profile: {
                id: 'bob-id',
                user_id: 'user-1',
                stage_name: 'Bob Builder',
                bio: undefined,
                specialties: [] as string[],
                hourly_rate: undefined,
                profile_image_url: undefined,
              },
            },
          ],
          error: null,
        });

      render(<ManageShow />);

      // Alice is visible on load
      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument();
        expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
      });

      // Add Bob as a second performer
      const addButton = screen.getByTestId('add-item-button');
      await user.click(addButton);

      const inputs = screen.getAllByRole('textbox');
      const newInput = inputs[inputs.length - 1];
      await user.type(newInput, 'Bob Builder');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // findOrCreatePerformerByName called once only — Alice skips via the continue branch
      await waitFor(() => {
        expect(mockPerformerService.findOrCreatePerformerByName).toHaveBeenCalledTimes(1);
        expect(mockPerformerService.findOrCreatePerformerByName).toHaveBeenCalledWith('Bob Builder');
      });

      // addPerformerToShowInstance called once only — for Bob at position 1
      await waitFor(() => {
        expect(mockShowsService.addPerformerToShowInstance).toHaveBeenCalledTimes(1);
        expect(mockShowsService.addPerformerToShowInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            show_instance_id: 'instance-1',
            performer_id: 'bob-id',
            position: 1,
          })
        );
      });

      // removePerformerFromShowInstance never called — Alice stays
      expect(mockShowsService.removePerformerFromShowInstance).not.toHaveBeenCalled();

      // Both performers visible in the UI after reload
      await waitFor(() => {
        expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
        expect(screen.getByText('Bob Builder')).toBeInTheDocument();
      });
    });
  });

  describe('Editing Performers', () => {
    it('should edit an existing performer name', async () => {
      const user = userEvent.setup();

      const existingPerformer = {
        id: 'existing-id',
        show_instance_id: 'instance-1',
        performer_id: 'existing-perf-id',
        position: 0,
        booking_status: 'confirmed' as const,
        payment_currency: 'USD',
        payment_status: 'unpaid' as const,
        invited_at: '2023-01-01T00:00:00.000Z',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z',
        notes: 'Jane Smith',
        performer_profile: {
          id: 'existing-perf-id',
          stage_name: 'Jane Smith',
          userId: 'user-1',
          specialties: []
        }
      };

      mockShowsService.getShowInstancePerformers.mockReset();
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({data: [existingPerformer], error: null}) // Initial load
        .mockResolvedValueOnce({data: [existingPerformer], error: null}) // Fetch for save
        .mockResolvedValueOnce({data: [existingPerformer], error: null}); // Reload after save

      render(<ManageShow/>);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Wait for performer to load
      await waitFor(() => expect(screen.getByText('Jane Smith')).toBeInTheDocument());

      // Click to edit
      await user.click(screen.getByText('Jane Smith'));

      // Find and modify the input
      const input = screen.getByRole('textbox') as HTMLInputElement;
      expect(input.value).toBe('Jane Smith');

      await user.clear(input);
      await user.type(input, 'Jane Doe');
      await user.keyboard('{Enter}');

      // Verify Save Changes button appears
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
    });
  });

  describe('Deleting Performers', () => {
    it('should delete a performer and save', async () => {
      const user = userEvent.setup();

      const performerToDelete = {
        id: 'delete-id',
        show_instance_id: 'instance-1',
        performer_id: 'delete-perf-id',
        position: 0,
        booking_status: 'confirmed' as const,
        payment_currency: 'USD',
        payment_status: 'unpaid' as const,
        invited_at: '2023-01-01T00:00:00.000Z',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z',
        notes: 'To Be Deleted',
        performer_profile: {
          id: 'delete-perf-id',
          stage_name: 'To Be Deleted',
          userId: 'user-1',
          specialties: []
        }
      };

      mockShowsService.getShowInstancePerformers.mockReset();
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({data: [performerToDelete], error: null}) // Initial load
        .mockResolvedValueOnce({data: [performerToDelete], error: null}) // Fetch for save
        .mockResolvedValueOnce({data: [], error: null}); // Reload after save

      mockShowsService.removePerformerFromShowInstance.mockResolvedValue({error: null});

      render(<ManageShow/>);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Wait for performer to load
      await waitFor(() => expect(screen.getByText('To Be Deleted')).toBeInTheDocument());

      // Delete the performer - button is always visible when not editing
      const deleteBtn = screen.getByTestId('delete-item-button-0');
      expect(deleteBtn).toBeInTheDocument();
      await user.click(deleteBtn);

      // Verify Save Changes appears after deletion
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());

      // Save
      await user.click(screen.getByTestId('save-changes-button'));

      // Verify deletion was called
      await waitFor(() => {
        expect(mockShowsService.removePerformerFromShowInstance).toHaveBeenCalledWith('delete-id');
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error when save fails', async () => {
      const user = userEvent.setup();

      mockShowsService.getShowInstancePerformers.mockReset();
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({data: [], error: null})
        .mockResolvedValueOnce({data: null, error: {message: 'Database error'}});

      render(<ManageShow/>);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Add a performer
      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.clear(input);
      await user.type(input, 'Test Performer');
      await user.keyboard('{Enter}');

      // Wait and save
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Verify error appears - the error message will include "Failed to fetch existing performers"
      await waitFor(() => {
        const errorElement = screen.queryByText((content, element) => {
          return element?.tagName.toLowerCase() === 'div' &&
                 content.includes('Failed to fetch existing performers');
        });
        expect(errorElement).toBeInTheDocument();
      }, { timeout: 3000 });
    });
  });

  describe('Discard Changes', () => {
    it('should revert instancePerformers to savedInstancePerformers when Discard is clicked', async () => {
      const user = userEvent.setup();

      mockPerformerService.findOrCreatePerformerByName.mockResolvedValue({
        data: { id: 'new-perf-id', stageName: 'New Performer', userId: 'user-1', specialties: [] },
        error: null,
      });

      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({ data: [], error: null }); // initial load only

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Add a performer so the card becomes dirty
      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'New Performer');
      await user.keyboard('{Enter}');

      // Save and Discard buttons should appear
      await waitFor(() => {
        expect(screen.getByTestId('save-changes-button')).toBeInTheDocument();
        expect(screen.getByTestId('discard-changes-button')).toBeInTheDocument();
      });

      // Click Discard
      await user.click(screen.getByTestId('discard-changes-button'));

      // Buttons should disappear (card is clean again)
      await waitFor(() => {
        expect(screen.queryByTestId('save-changes-button')).not.toBeInTheDocument();
        expect(screen.queryByTestId('discard-changes-button')).not.toBeInTheDocument();
      });

      // The newly added performer should be gone
      expect(screen.queryByText('New Performer')).not.toBeInTheDocument();
    });
  });
});

