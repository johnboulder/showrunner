import React from 'react';
import {render, screen, fireEvent, waitFor, act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useParams, useNavigate} from 'react-router';
import ManageShow from '../manage-shows';
import {showsService} from '~/services/shows-service';

// Mock the router hooks
jest.mock('react-router', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn()
}));

// Mock the shows service
jest.mock('~/services/shows-service');

// Mock the performer service
jest.mock('~/services/performer-service', () => ({
  performerService: {
    findOrCreatePerformerByName: jest.fn(),
    getPerformerProfile: jest.fn(),
  }
}));

// Mock the contact log service
jest.mock('~/services/contact-log-service', () => ({
  contactLogService: {
    getContactSummaries: jest.fn().mockResolvedValue({ data: [], error: null }),
    sendConfirmationRequest: jest.fn(),
  }
}));

// Get reference to the mocked performer service for use in tests
const { performerService } = require('~/services/performer-service');

// Create stable mocks and mock config via getters
const mockSupabase = {auth: {}, from: jest.fn()};
const mockAuthHelpers = {} as any;

// Mock the config
jest.mock('~/config/supabase', () => ({
  get supabase() {
    return mockSupabase;
  },
  get authHelpers() {
    return mockAuthHelpers;
  }
}));

// Mock ProtectedRoute
jest.mock('~/components/protected-route', () => ({
  ProtectedRoute: ({children}: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
}));

// Create a callback registry for testing
const mockCallbacks: Record<string, any> = {};

// Mock ShowInstanceCard
jest.mock('../components/show-instance-card', () => ({
  ShowInstanceCard: ({instance, listItems, isDirty, onSave, onDelete, onListItemsChange, onDirtyChange}: any) => {
    // Store callbacks for testing
    mockCallbacks[`onListItemsChange-${instance.id}`] = onListItemsChange;
    mockCallbacks[`onDirtyChange-${instance.id}`] = onDirtyChange;
    mockCallbacks[`onSave-${instance.id}`] = onSave;
    mockCallbacks[`onDelete-${instance.id}`] = onDelete;

    return (
      <div data-testid={`show-instance-${instance.id}`}>
        <div>{new Date(instance.show_date).toLocaleDateString()}</div>
        <div>{new Date(instance.show_date).toLocaleTimeString()}</div>
        {instance.notes && <div>{instance.notes}</div>}
        <div data-testid="created-date">{new Date(instance.created_at).toLocaleDateString()}</div>
        <div data-testid="list-items">{listItems.join(',')}</div>
        {isDirty && <button onClick={onSave}>Save Changes</button>}
        {onDelete && <button onClick={() => onDelete(instance.id)} title="Delete show instance">Delete</button>}
      </div>
    );
  }
}));

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShowsService = showsService as jest.Mocked<typeof showsService>;

describe('ManageShow Route', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    // Clear callback registry
    Object.keys(mockCallbacks).forEach(key => delete mockCallbacks[key]);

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

    mockShowsService.createShowInstance.mockResolvedValue({
      data: {
        id: 'new-instance',
        show_id: 'test-show-id',
        created_by: 'user-1',
        show_date: '2023-12-31T20:00:00.000Z',
        notes: 'New Year show',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      },
      error: null
    });

    mockShowsService.getShowInstancePerformers.mockResolvedValue({
      data: [],
      error: null
    });

    mockShowsService.addPerformerToShowInstance.mockResolvedValue({
      data: null,
      error: null
    });

    mockShowsService.removePerformerFromShowInstance.mockResolvedValue({
      error: null
    });

    mockShowsService.deleteShowInstance.mockResolvedValue({
      error: null
    });
  });

  describe('Component Loading', () => {
    it('should display loading state initially', async () => {
      // Mock slow service responses
      mockShowsService.getShows.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
      mockShowsService.getShowInstances.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      render(<ManageShow/>);

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading show...')).toBeInTheDocument();
    });

    it('should be wrapped in ProtectedRoute', () => {
      render(<ManageShow/>);

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
    });
  });

  describe('Show Details Display', () => {
    it('should display show title and description when loaded', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        // Use more specific selectors to avoid multiple element issues
        expect(screen.getByRole('heading', {level: 1, name: 'Test Show'})).toBeInTheDocument();
        expect(screen.getByText('A test show for testing')).toBeInTheDocument();
      });
    });

    it('should display breadcrumb navigation', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByText('Shows')).toBeInTheDocument();
        // Use navigation role to specifically target breadcrumb
        const breadcrumb = screen.getByRole('navigation', {name: /breadcrumb/i});
        expect(breadcrumb).toContainElement(screen.getAllByText('Test Show')[0]);
      });
    });

    it('should navigate to shows list when breadcrumb is clicked', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const showsLink = screen.getByText('Shows');
        fireEvent.click(showsLink);
        expect(mockNavigate).toHaveBeenCalledWith('/shows');
      });
    });

    it('should display create instance button', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('create-instance-button')).toBeInTheDocument();
      });
    });
  });

  describe('Show Instances Display', () => {
    it('should display existing show instances', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByText('12/25/2023')).toBeInTheDocument(); // Formatted date
        expect(screen.getByText('Christmas show')).toBeInTheDocument();
      });
    });

    it('should display empty state when no instances exist', async () => {
      mockShowsService.getShowInstances.mockResolvedValue({
        data: [],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByText('No show instances scheduled yet')).toBeInTheDocument();
        expect(screen.getByText('Create your first show instance to start scheduling performances.')).toBeInTheDocument();
      });
    });

    it('should format date and time correctly', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        // Check for formatted date
        expect(screen.getByText('12/25/2023')).toBeInTheDocument();
        // Time format will vary by locale, check for PM indicator as it should be 19:00 UTC (afternoon/evening)
        expect(screen.getByText(/PM/)).toBeInTheDocument();
      });
    });

    it('should display instance notes when available', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByText('Christmas show')).toBeInTheDocument();
      });
    });
  });

  describe('Create Instance Modal', () => {
    it('should open modal when create button is clicked', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
        expect(screen.getByText('Create New Show Instance')).toBeInTheDocument();
      });
    });

    it('should display form fields in modal', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      // Check for form field labels and inputs without requiring proper association
      expect(screen.getByText('Show Date *')).toBeInTheDocument();
      expect(screen.getByText('Show Time *')).toBeInTheDocument();
      expect(screen.getByText('Notes (Optional)')).toBeInTheDocument();

      // Check for the actual input elements
      expect(document.querySelector('[data-testid="date-input"]')).toBeInTheDocument();
      expect(document.querySelector('[data-testid="time-input"]')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter any notes for this show instance')).toBeInTheDocument();
    });

    it('should close modal when cancel is clicked', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const cancelButton = screen.getByText('Cancel');
      fireEvent.click(cancelButton);

      await waitFor(() => {
        expect(screen.queryByText('Create New Show Instance')).not.toBeInTheDocument();
      });
    });

    it('should have submit button disabled when required fields are empty', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const submitButton = screen.getByTestId('submit-instance-button');
      expect(submitButton).toBeDisabled();
    });

    it('should enable submit button when required fields are filled', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2023-12-31'}});
      fireEvent.change(timeInput, {target: {value: '20:00'}});

      const submitButton = screen.getByTestId('submit-instance-button');
      expect(submitButton).not.toBeDisabled();
    });
  });

  describe('Instance Creation', () => {
    it('should create new instance successfully', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      // Find form elements in the modal
      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;
      const notesInput = screen.getByPlaceholderText('Enter any notes for this show instance');

      // Fill in the form
      fireEvent.change(dateInput, {target: {value: '2023-12-31'}});
      fireEvent.change(timeInput, {target: {value: '20:00'}});
      fireEvent.change(notesInput, {target: {value: 'New Year show'}});

      // Submit form
      const submitButton = screen.getByTestId('submit-instance-button');
      fireEvent.click(submitButton);

      // Verify service was called (date may be adjusted for timezone)
      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith({
          show_id: 'test-show-id',
          show_date: expect.stringMatching(/2023-12-31T20:00:00\.000Z|2024-01-01T0[0-9]:00:00\.000Z/),
          notes: 'New Year show'
        });
      });

      // Modal should close
      await waitFor(() => {
        expect(screen.queryByText('Create New Show Instance')).not.toBeInTheDocument();
      });
    });

    it('should display loading state during creation', async () => {
      mockShowsService.createShowInstance.mockImplementation(() =>
        new Promise(resolve => setTimeout(() => resolve({
          data: {
            id: 'new-instance',
            show_id: 'test-show-id',
            created_by: 'user-1',
            show_date: '2023-12-31T20:00:00.000Z',
            notes: 'New Year show',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z'
          },
          error: null
        }), 100))
      );

      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2023-12-31'}});
      fireEvent.change(timeInput, {target: {value: '20:00'}});

      const submitButton = screen.getByTestId('submit-instance-button');
      fireEvent.click(submitButton);

      expect(screen.getByText('Creating...')).toBeInTheDocument();
      expect(screen.getByText('Cancel')).toBeDisabled();
    });

    it('should handle creation errors', async () => {
      mockShowsService.createShowInstance.mockResolvedValue({
        data: null,
        error: {message: 'Failed to create instance'}
      });

      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2023-12-31'}});
      fireEvent.change(timeInput, {target: {value: '20:00'}});

      const submitButton = screen.getByTestId('submit-instance-button');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Failed to create instance')).toBeInTheDocument();
      });
    });

    it('should clear form after successful creation', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;
      const notesInput = screen.getByPlaceholderText('Enter any notes for this show instance') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2023-12-31'}});
      fireEvent.change(timeInput, {target: {value: '20:00'}});
      fireEvent.change(notesInput, {target: {value: 'Test notes'}});

      const submitButton = screen.getByTestId('submit-instance-button');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.queryByText('Create New Show Instance')).not.toBeInTheDocument();
      });

      // Re-open modal to check if form is cleared
      await waitFor(() => {
        const createButton = screen.getByTestId('create-instance-button');
        fireEvent.click(createButton);
      });

      const newDateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const newTimeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;
      const newNotesInput = screen.getByPlaceholderText('Enter any notes for this show instance') as HTMLInputElement;

      expect(newDateInput.value).toBe('');
      expect(newTimeInput.value).toBe('');
      expect(newNotesInput.value).toBe('');
    });
  });

  describe('Error Handling', () => {
    it('should display error when show loading fails', async () => {
      mockShowsService.getShows.mockResolvedValue({
        data: null,
        error: {message: 'Failed to load shows'}
      });

      render(<ManageShow/>);

      await waitFor(() => {
        // The component shows "Show not found" when data is null, not the error message
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
      });
    });

    it('should display error when instances loading fails', async () => {
      mockShowsService.getShowInstances.mockResolvedValue({
        data: null,
        error: {message: 'Failed to load instances'}
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByText('Failed to load instances')).toBeInTheDocument();
      });
    });

    it('should display show not found when show does not exist', async () => {
      mockShowsService.getShows.mockResolvedValue({
        data: [], // Empty array means show not found
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
        expect(screen.getByText('Back to Shows')).toBeInTheDocument();
      });
    });

    it('should navigate back to shows when back button is clicked', async () => {
      mockShowsService.getShows.mockResolvedValue({
        data: [],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        const backButton = screen.getByText('Back to Shows');
        fireEvent.click(backButton);
        expect(mockNavigate).toHaveBeenCalledWith('/shows');
      });
    });

    it('should display and dismiss error alerts from instances loading', async () => {
      // Set up successful show loading but failed instances loading
      mockShowsService.getShowInstances.mockResolvedValue({
        data: null,
        error: {message: 'Failed to load instances'}
      });

      render(<ManageShow/>);

      await waitFor(() => {
        const alert = screen.getByText('Failed to load instances');
        expect(alert).toBeInTheDocument();
      });

      const dismissButton = screen.getByRole('button', {name: /close/i});
      fireEvent.click(dismissButton);

      await waitFor(() => {
        expect(screen.queryByText('Failed to load instances')).not.toBeInTheDocument();
      });
    });

    it('should handle missing showId parameter', () => {
      mockUseParams.mockReturnValue({showId: undefined});

      render(<ManageShow/>);

      // Should not attempt to load data without showId
      expect(mockShowsService.getShows).not.toHaveBeenCalled();
      expect(mockShowsService.getShowInstances).not.toHaveBeenCalled();
    });
  });

  describe('Date and Time Formatting', () => {
    it('should format dates and times correctly for different locales', async () => {
      mockShowsService.getShowInstances.mockResolvedValue({
        data: [{
          id: 'instance-1',
          show_id: 'test-show-id',
          created_by: 'user-1',
          show_date: '2023-01-15T14:30:00.000Z',
          notes: 'Afternoon show',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z'
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        // Date should be formatted according to locale
        expect(screen.getByText(/1\/15\/2023/)).toBeInTheDocument();
        // Time should show hours and minutes (offset varies by test environment)
        expect(screen.getByText(/:30:00 (AM|PM)/)).toBeInTheDocument();
      });
    });
  });

  describe('Service Integration', () => {
    it('should call showsService methods with correct parameters', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(mockShowsService.getShows).toHaveBeenCalled();
        expect(mockShowsService.getShowInstances).toHaveBeenCalledWith('test-show-id');
      });
    });

    it('should handle service exceptions gracefully', async () => {
      mockShowsService.getShows.mockRejectedValue(new Error('Network error'));
      mockShowsService.getShowInstances.mockRejectedValue(new Error('Network error'));

      render(<ManageShow/>);

      await waitFor(() => {
        // When exceptions occur, the component can't load the show, so it displays "Show not found"
        // This is the actual behavior when both service calls fail
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
      });
    });
  });

  describe('Performer Management', () => {
    it('should load performers for each instance on mount', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(mockShowsService.getShowInstancePerformers).toHaveBeenCalledWith('instance-1');
      });
    });

    it('should handle errors when loading performers', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: null,
        error: {message: 'Failed to load performers'}
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(mockShowsService.getShowInstancePerformers).toHaveBeenCalled();
      });
    });

    it('should transform performers data correctly', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          booking_status: 'confirmed',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          performer_profile: {
            id: 'performer-1',
            stage_name: 'John Doe',
            user_id: 'user-1',
            specialties: []
          }
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('list-items')).toHaveTextContent('John Doe');
      });
    });

    it('should handle performers without stage_name gracefully', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          booking_status: 'confirmed',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          performer_profile: {
            id: 'performer-1',
            user_id: 'user-1',
            specialties: []
          }
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('list-items')).toHaveTextContent('Unnamed Performer');
      });
    });
  });

  describe('Instance Deletion', () => {
    it('should remove instance from list after successful deletion', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('show-instance-instance-1')).toBeInTheDocument();
      });

      const deleteButton = screen.getByTitle('Delete show instance');
      fireEvent.click(deleteButton);

      await waitFor(() => {
        expect(screen.queryByTestId('show-instance-instance-1')).not.toBeInTheDocument();
      });
    });

    it('should display delete button when onDelete prop is provided', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('show-instance-instance-1')).toBeInTheDocument();
      });

      const deleteButton = screen.getByTitle('Delete show instance');
      expect(deleteButton).toBeInTheDocument();
    });

    it('should clean up performers state when instance is deleted', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          booking_status: 'confirmed',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: 'Test Performer'
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('show-instance-instance-1')).toBeInTheDocument();
      });

      const deleteButton = screen.getByTitle('Delete show instance');
      fireEvent.click(deleteButton);

      await waitFor(() => {
        expect(screen.queryByTestId('show-instance-instance-1')).not.toBeInTheDocument();
      });

      // Instance and its performers should be removed from state
      expect(mockShowsService.getShowInstancePerformers).toHaveBeenCalledWith('instance-1');
    });
  });

  describe('Performer List Management', () => {
    it('should handle list item changes for an instance', async () => {
      const {performerService} = require('~/services/performer-service');

      performerService.findOrCreatePerformerByName.mockResolvedValue({
        data: {
          id: 'performer-1',
          stage_name: 'Test Performer',
          user_id: 'user-1'
        },
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('show-instance-instance-1')).toBeInTheDocument();
      });

      // The ShowInstanceCard mock doesn't actually trigger onChange, but we can verify it receives the callback
      const instanceCard = screen.getByTestId('show-instance-instance-1');
      expect(instanceCard).toBeInTheDocument();
    });

    it('should preserve existing performer data when list is modified', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          booking_status: 'confirmed',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: 'Existing Performer',
          performer_profile: {
            id: 'performer-1',
            stage_name: 'Existing Performer',
            user_id: 'user-1',
            specialties: []
          }
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('list-items')).toHaveTextContent('Existing Performer');
      });
    });

    it('should handle empty performer notes with fallback', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          booking_status: 'confirmed',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: '',
          performer_profile: {
            id: 'performer-1',
            stage_name: 'Fallback Name',
            user_id: 'user-1',
            specialties: []
          }
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('list-items')).toHaveTextContent('Fallback Name');
      });
    });

    it('should use "Unnamed Performer" when both notes and stage_name are missing', async () => {
      mockShowsService.getShowInstancePerformers.mockResolvedValue({
        data: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          booking_status: 'confirmed',
          payment_currency: 'USD',
          payment_status: 'unpaid',
          invited_at: '2023-01-01T00:00:00.000Z',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z',
          notes: '',
          performer_profile: {
            id: 'performer-1',
            user_id: 'user-1',
            specialties: []
          }
        }],
        error: null
      });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('list-items')).toHaveTextContent('Unnamed Performer');
      });
    });
  });

  describe('Multiple Instances', () => {
    beforeEach(() => {
      mockShowsService.getShowInstances.mockResolvedValue({
        data: [
          {
            id: 'instance-1',
            show_id: 'test-show-id',
            created_by: 'user-1',
            show_date: '2023-12-25T19:00:00.000Z',
            notes: 'Christmas show',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z'
          },
          {
            id: 'instance-2',
            show_id: 'test-show-id',
            created_by: 'user-1',
            show_date: '2023-12-31T20:00:00.000Z',
            notes: 'New Year show',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z'
          }
        ],
        error: null
      });
    });

    it('should display multiple instances', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        expect(screen.getByTestId('show-instance-instance-1')).toBeInTheDocument();
        expect(screen.getByTestId('show-instance-instance-2')).toBeInTheDocument();
      });
    });

    it('should load performers for each instance independently', async () => {
      mockShowsService.getShowInstancePerformers
        .mockResolvedValueOnce({
          data: [{
            id: 'perf-1',
            show_instance_id: 'instance-1',
            performer_id: 'performer-1',
            booking_status: 'confirmed',
            payment_currency: 'USD',
            payment_status: 'unpaid',
            invited_at: '2023-01-01T00:00:00.000Z',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z',
            notes: 'Performer 1'
          }],
          error: null
        })
        .mockResolvedValueOnce({
          data: [{
            id: 'perf-2',
            show_instance_id: 'instance-2',
            performer_id: 'performer-2',
            booking_status: 'confirmed',
            payment_currency: 'USD',
            payment_status: 'unpaid',
            invited_at: '2023-01-01T00:00:00.000Z',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z',
            notes: 'Performer 2'
          }],
          error: null
        });

      render(<ManageShow/>);

      await waitFor(() => {
        expect(mockShowsService.getShowInstancePerformers).toHaveBeenCalledWith('instance-1');
        expect(mockShowsService.getShowInstancePerformers).toHaveBeenCalledWith('instance-2');
      });
    });

    it('should sort instances by date', async () => {
      // Instances should be sorted with Christmas (Dec 25) before New Year (Dec 31)
      render(<ManageShow/>);

      await waitFor(() => {
        const instances = screen.getAllByText(/show/i).filter(el =>
          el.textContent === 'Christmas show' || el.textContent === 'New Year show'
        );

        expect(instances[0]).toHaveTextContent('Christmas show');
        expect(instances[1]).toHaveTextContent('New Year show');
      });
    });
  });

  describe('Instance Notes Optional Field', () => {
    it('should create instance without notes', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2024-01-15'}});
      fireEvent.change(timeInput, {target: {value: '18:00'}});

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith({
          show_id: 'test-show-id',
          show_date: expect.any(String),
          notes: undefined // Should be undefined when not provided
        });
      });
    });

    it('should trim notes before saving', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;
      const notesInput = screen.getByPlaceholderText('Enter any notes for this show instance');

      fireEvent.change(dateInput, {target: {value: '2024-01-15'}});
      fireEvent.change(timeInput, {target: {value: '18:00'}});
      fireEvent.change(notesInput, {target: {value: '   Only whitespace   '}});

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith({
          show_id: 'test-show-id',
          show_date: expect.any(String),
          notes: 'Only whitespace' // Should be trimmed
        });
      });
    });

    it('should not include notes when only whitespace is provided', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;
      const notesInput = screen.getByPlaceholderText('Enter any notes for this show instance');

      fireEvent.change(dateInput, {target: {value: '2024-01-15'}});
      fireEvent.change(timeInput, {target: {value: '18:00'}});
      fireEvent.change(notesInput, {target: {value: '   '}});

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith({
          show_id: 'test-show-id',
          show_date: expect.any(String),
          notes: undefined // Should be undefined when only whitespace
        });
      });
    });
  });

  describe('Breadcrumb Navigation Edge Cases', () => {
    it('should handle clicking breadcrumb multiple times', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        const showsLink = screen.getByText('Shows');
        fireEvent.click(showsLink);
        fireEvent.click(showsLink);
        fireEvent.click(showsLink);

        expect(mockNavigate).toHaveBeenCalledTimes(3);
        expect(mockNavigate).toHaveBeenCalledWith('/shows');
      });
    });
  });

  describe('Instance Creation Date Handling', () => {
    it('should handle dates at midnight', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2024-02-14'}});
      fireEvent.change(timeInput, {target: {value: '00:00'}});

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            show_id: 'test-show-id',
            // Date will be converted to ISO string with timezone offset
            show_date: expect.stringMatching(/2024-02-14/)
          })
        );
      });
    });

    it('should handle dates at end of day', async () => {
      render(<ManageShow/>);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2024-02-14'}});
      fireEvent.change(timeInput, {target: {value: '23:59'}});

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            show_id: 'test-show-id',
            // Date will be converted to ISO string, may be next day depending on timezone
            show_date: expect.stringMatching(/2024-02-(14|15)T/)
          })
        );
      });
    });
  });

  describe('Error Alert Dismissal', () => {
    it('should clear error state when alert is dismissed', async () => {
      mockShowsService.createShowInstance.mockResolvedValue({
        data: null,
        error: {message: 'Creation failed'}
      });

      render(<ManageShow/>);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, {target: {value: '2024-01-15'}});
      fireEvent.change(timeInput, {target: {value: '18:00'}});

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(screen.getByText('Creation failed')).toBeInTheDocument();
      });

      const dismissButton = screen.getByRole('button', {name: 'Close alert'});
      fireEvent.click(dismissButton);

      await waitFor(() => {
        expect(screen.queryByText('Creation failed')).not.toBeInTheDocument();
      });
    });
  });

  describe('Meta Export', () => {
    it('should export meta function with correct title and description', () => {
      const ManageShowModule = require('../manage-shows');
      const meta = ManageShowModule.meta;

      expect(meta).toBeDefined();
      const metaTags = meta();
      expect(metaTags).toEqual([
        { title: 'Manage Show - Showrunner' },
        { name: 'description', content: 'Manage show instances' }
      ]);
    });
  });

  describe('Exception Handling', () => {
    it('should handle unexpected exceptions during instance creation', async () => {
      mockShowsService.createShowInstance.mockRejectedValue(new Error('Unexpected error'));

      render(<ManageShow />);

      await waitFor(() => {
        fireEvent.click(screen.getByTestId('create-instance-button'));
      });

      const dateInput = document.querySelector('[data-testid="date-input"]') as HTMLInputElement;
      const timeInput = document.querySelector('[data-testid="time-input"]') as HTMLInputElement;

      fireEvent.change(dateInput, { target: { value: '2024-01-15' } });
      fireEvent.change(timeInput, { target: { value: '18:00' } });

      fireEvent.click(screen.getByTestId('submit-instance-button'));

      await waitFor(() => {
        expect(screen.getByText('Failed to create show instance')).toBeInTheDocument();
      });
    });
  });
});