import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ManageShow from '../manage-shows';
import { useParams, useNavigate } from 'react-router';
import { showsService } from '~/services/shows-service';
import { performerService } from '~/services/performer-service';

// Mock the router hooks
jest.mock('react-router', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn()
}));

// Mock the shows service
jest.mock('~/services/shows-service');

// Mock the performer service
jest.mock('~/services/performer-service');

// Mock the config
jest.mock('~/config/supabase', () => ({
  supabase: { auth: {}, from: jest.fn() },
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
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => 
    <div data-testid="protected-route">{children}</div>
}));

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShowsService = showsService as jest.Mocked<typeof showsService>;
const mockPerformerService = performerService as jest.Mocked<typeof performerService>;

describe('ManageShow - Performer Integration Tests', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseParams.mockReturnValue({ showId: 'test-show-id' });
    mockUseNavigate.mockReturnValue(mockNavigate);

    // Default successful service mocks
    mockShowsService.getShows.mockResolvedValue({
      data: [{
        id: 'test-show-id',
        user_id: 'user-1',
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
        user_id: 'user-1',
        show_date: '2023-12-25T19:00:00.000Z',
        notes: 'Christmas show',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });

    mockShowsService.deleteShowInstance.mockResolvedValue({ error: null });
  });

  describe('Adding New Performers', () => {
    it('should add a new performer and save correctly', async () => {
      const user = userEvent.setup();

      // Mock performer service to create new performer
      mockPerformerService.findOrCreatePerformerByName.mockResolvedValue({
        data: { 
          id: 'new-perf-id', 
          stageName: 'Alice Wonder', 
          userId: 'user-1', 
          specialties: [] 
        },
        error: null
      });

      // Mock performer loading sequence
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({ data: [], error: null }) // Initial load
        .mockResolvedValueOnce({ data: [], error: null }) // Fetch for save
        .mockResolvedValueOnce({ // Reload after save
          data: [{
            id: 'saved-perf-id',
            show_instance_id: 'instance-1',
            performer_id: 'new-perf-id',
            booking_status: 'pending' as const,
            payment_currency: 'USD',
            payment_status: 'unpaid' as const,
            invited_at: '2023-01-01T00:00:00.000Z',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z',
            performer_profile: {
              id: 'new-perf-id',
              user_id: 'user-1',
              stage_name: 'Alice Wonder',
              bio: 'Performer bio',
              specialties: [],
              hourly_rate: 100,
              profile_image_url: undefined
            }
          }],
          error: null
        });

      mockShowsService.addPerformerToShowInstance.mockResolvedValue({
        data: {
          id: 'saved-perf-id',
          show_instance_id: 'instance-1',
          performer_id: 'new-perf-id',
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
        },
        error: null
      });

      render(<ManageShow />);

      // Wait for page to load
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Click add item button
      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      // Type performer name
      const input = screen.getByRole('textbox');
      await user.type(input, 'Alice Wonder');
      await user.keyboard('{Enter}');

      // Wait for save button to appear
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());

      // Click save
      await user.click(screen.getByTestId('save-changes-button'));

      // Verify performer was created via service
      await waitFor(() => {
        expect(mockPerformerService.findOrCreatePerformerByName).toHaveBeenCalledWith('Alice Wonder');
      });

      // Verify performer was added to show instance WITHOUT notes field for name
      await waitFor(() => {
        expect(mockShowsService.addPerformerToShowInstance).toHaveBeenCalledWith({
          show_instance_id: 'instance-1',
          performer_id: 'new-perf-id',
          booking_status: 'pending',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          // No notes field - performer name comes from profile
        });
      });

      // Verify performer name is displayed after reload
      await waitFor(() => {
        expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
      });
    });

    it('should handle existing performer correctly', async () => {
      const user = userEvent.setup();

      // Mock finding existing performer
      mockPerformerService.findOrCreatePerformerByName.mockResolvedValue({
        data: { 
          id: 'existing-perf-id', 
          stageName: 'Bob Builder', 
          userId: 'other-user', 
          specialties: [] 
        },
        error: null
      });

      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({ data: [], error: null })
        .mockResolvedValueOnce({ data: [], error: null })
        .mockResolvedValueOnce({
          data: [{
            id: 'linked-perf-id',
            show_instance_id: 'instance-1',
            performer_id: 'existing-perf-id',
            booking_status: 'pending' as const,
            payment_currency: 'USD',
            payment_status: 'unpaid' as const,
            invited_at: '2023-01-01T00:00:00.000Z',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z',
            performer_profile: {
              id: 'existing-perf-id',
              user_id: 'other-user',
              stage_name: 'Bob Builder',
              bio: undefined,
              specialties: [],
              hourly_rate: undefined,
              profile_image_url: undefined
            }
          }],
          error: null
        });

      mockShowsService.addPerformerToShowInstance.mockResolvedValue({
        data: {
          id: 'linked-perf-id',
          show_instance_id: 'instance-1',
          performer_id: 'existing-perf-id',
          booking_status: 'pending' as const,
          payment_currency: 'USD',
          payment_status: 'unpaid' as const,
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
        },
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'Bob Builder');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Should link existing performer, not create new one
      await waitFor(() => {
        expect(mockPerformerService.findOrCreatePerformerByName).toHaveBeenCalledWith('Bob Builder');
        expect(mockShowsService.addPerformerToShowInstance).toHaveBeenCalled();
      });
    });

    it('should filter out empty performers before saving', async () => {
      const user = userEvent.setup();

      mockShowsService.getShowInstancePerformers
        .mockResolvedValue({ data: [], error: null });

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      // Add an empty item but don't fill it in
      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      // Just press Enter without typing anything
      const input = screen.getByRole('textbox');
      await user.keyboard('{Enter}');

      // Save button should appear (because we edited)
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Should NOT try to create a performer for empty name
      await waitFor(() => {
        expect(mockPerformerService.findOrCreatePerformerByName).not.toHaveBeenCalled();
        expect(mockShowsService.addPerformerToShowInstance).not.toHaveBeenCalled();
      });
    });
  });

  describe('Viewing Existing Performers', () => {
    it('should display performers loaded from database with stage_name', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'profile-1',
          booking_status: 'confirmed' as const,
          payment_currency: 'USD',
          payment_status: 'paid' as const,
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: 'Should not be used for display',
          performer_profile: {
            id: 'profile-1',
            user_id: 'user-1',
            stage_name: 'Charlie Chaplin',
            bio: 'Famous performer',
            specialties: ['comedy'],
            hourly_rate: 200,
            profile_image_url: undefined
          }
        }],
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument();
      });

      // Should display stage_name, not notes
      await waitFor(() => {
        expect(screen.getByText('Charlie Chaplin')).toBeInTheDocument();
        expect(screen.queryByText('Should not be used for display')).not.toBeInTheDocument();
      });
    });
  });

  describe('Removing Performers', () => {
    it('should remove performer and sync with database on save', async () => {
      const user = userEvent.setup();

      const existingPerformer = {
        id: 'perf-to-delete',
        show_instance_id: 'instance-1',
        performer_id: 'profile-1',
        booking_status: 'pending' as const,
        payment_currency: 'USD',
        payment_status: 'unpaid' as const,
        invited_at: '2023-01-01T00:00:00.000Z',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z',
        performer_profile: {
          id: 'profile-1',
          user_id: 'user-1',
          stage_name: 'To Be Removed',
          bio: undefined,
          specialties: [],
          hourly_rate: undefined,
          profile_image_url: undefined
        }
      };

      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({ data: [existingPerformer], error: null }) // Initial load
        .mockResolvedValueOnce({ data: [existingPerformer], error: null }) // Fetch for save
        .mockResolvedValueOnce({ data: [], error: null }); // Reload after delete

      mockShowsService.removePerformerFromShowInstance.mockResolvedValue({ error: null });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument();
        expect(screen.getByText('To Be Removed')).toBeInTheDocument();
      });

      // Hover to reveal delete button
      const performerText = screen.getByText('To Be Removed');
      const performerContainer = performerText.closest('div');
      
      if (performerContainer) {
        fireEvent.mouseEnter(performerContainer);
      }

      // Wait for delete button to appear and click it
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const deleteButtons = screen.getAllByRole('button');
      const deleteButton = deleteButtons.find(btn => 
        btn.getAttribute('data-testid')?.includes('delete-item-button')
      );

      expect(deleteButton).toBeDefined();
      if (deleteButton) {
        await user.click(deleteButton);
      }

      // Save changes
      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Verify removal was called
      await waitFor(() => {
        expect(mockShowsService.removePerformerFromShowInstance).toHaveBeenCalledWith('perf-to-delete');
      });

      // Performer should be gone after reload
      await waitFor(() => {
        expect(screen.queryByText('To Be Removed')).not.toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error when performer creation fails', async () => {
      const user = userEvent.setup();

      mockPerformerService.findOrCreatePerformerByName.mockResolvedValue({
        data: null,
        error: { message: 'Database connection failed' }
      });

      mockShowsService.getShowInstancePerformers.mockResolvedValue({ data: [], error: null });

      render(<ManageShow />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'Test Show' })).toBeInTheDocument());

      const addButton = await screen.findByTestId('add-item-button');
      await user.click(addButton);

      const input = screen.getByRole('textbox');
      await user.type(input, 'Error Test');
      await user.keyboard('{Enter}');

      await waitFor(() => expect(screen.getByTestId('save-changes-button')).toBeInTheDocument());
      await user.click(screen.getByTestId('save-changes-button'));

      // Should display error
      await waitFor(() => {
        const errorElement = screen.getByTestId('error-alert');
        expect(errorElement).toBeInTheDocument();
        expect(errorElement.textContent).toContain('Failed to create performer profile');
      });
    });
  });
});
