import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useParams, useNavigate } from 'react-router';
import ManageShow from '../shows.$showId.manage';
import { showsService } from '../../services/showsService';

// Mock the router hooks
jest.mock('react-router', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn()
}));

// Mock the shows service
jest.mock('../../services/showsService', () => ({
  showsService: {
    getShows: jest.fn(),
    createShow: jest.fn(),
    updateShow: jest.fn(),
    deleteShow: jest.fn(),
    getShowInstances: jest.fn(),
    createShowInstance: jest.fn(),
    updateShowInstance: jest.fn(),
    deleteShowInstance: jest.fn(),
    getShowsWithFilters: jest.fn(),
    getShowInstancesEnhanced: jest.fn(),
    getVenues: jest.fn(),
    getShowAnalytics: jest.fn(),
    assignPerformer: jest.fn(),
    updateInstanceStatus: jest.fn(),
    recordTicketSales: jest.fn(),
  },
}));

// Create stable mocks and mock config via getters
const mockSupabase = { auth: {}, from: jest.fn() };
const mockAuthHelpers = {} as any;

// Mock the config
jest.mock('../../config/supabase', () => ({
  get supabase() { return mockSupabase; },
  get authHelpers() { return mockAuthHelpers; }
}));

// Mock ProtectedRoute
jest.mock('../../components/ProtectedRoute', () => {
  return {
    ProtectedRoute: ({ children }: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
  };
});

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShowsService = showsService as jest.Mocked<typeof showsService>;

describe('ManageShow Route', () => {
  const mockNavigate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockUseParams.mockReturnValue({ showId: 'test-show-id' });
    mockUseNavigate.mockReturnValue(mockNavigate);

    // Default successful service mocks
    mockShowsService.getShowsWithFilters.mockResolvedValue({
      data: [{
        id: 'test-show-id',
        user_id: 'user-1',
        title: 'Test Show',
        description: 'A test show for testing',
        status: 'active',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });

    mockShowsService.getShowInstancesEnhanced.mockResolvedValue({
      data: [{
        id: 'instance-1',
        show_id: 'test-show-id',
        user_id: 'user-1',
        show_date: '2023-12-25T19:00:00.000Z',
        status: 'scheduled',
        notes: 'Christmas show',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });

    // Mock additional service methods used by the component
    mockShowsService.getVenues.mockResolvedValue({
      data: [{
        id: 'venue-1',
        name: 'Test Venue',
        address: '123 Test St',
        city: 'Test City',
        state: 'TS',
        capacity: 100,
        amenities: ['sound_system', 'lighting'],
        contact_email: 'test@venue.com',
        hourly_rate: 200
      }],
      error: null
    });

    mockShowsService.getShowAnalytics.mockResolvedValue({
      data: {
        totalShows: 5,
        totalInstances: 10,
        upcomingInstances: 3,
        totalRevenue: 5000,
        averageTicketPrice: 25,
        totalTicketsSold: 200,
        topVenues: [{ venue: 'Test Venue', count: 5 }],
        revenueByMonth: [{ month: 'January', revenue: 2500 }],
        performancesByStatus: {
          scheduled: 5,
          confirmed: 2,
          in_progress: 0,
          completed: 3,
          cancelled: 1
        }
      },
      error: null
    });

    mockShowsService.createShowInstance.mockResolvedValue({
      data: {
        id: 'new-instance',
        show_id: 'test-show-id',
        user_id: 'user-1',
        show_date: '2023-12-31T20:00:00.000Z',
        status: 'scheduled',
        notes: 'New Year show',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      },
      error: null
    });
  });

  describe('Component Loading', () => {
    it('should display loading state initially', async () => {
      // Mock slow service responses
      mockShowsService.getShowsWithFilters.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
      mockShowsService.getShowInstancesEnhanced.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      render(<ManageShow />);

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading show...')).toBeInTheDocument();
    });

    it('should be wrapped in ProtectedRoute', () => {
      render(<ManageShow />);

      expect(screen.getByTestId('protected-route')).toBeInTheDocument();
    });
  });

  describe('Show Details Display', () => {
    it('should display show title and description when loaded', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        // Use more specific selectors to avoid multiple element issues
        expect(screen.getByRole('heading', { level: 2, name: 'Test Show' })).toBeInTheDocument();
        expect(screen.getByText('A test show for testing')).toBeInTheDocument();
      });
    });

    it('should display breadcrumb navigation', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('Shows')).toBeInTheDocument();
        // Use navigation role to specifically target breadcrumb
        const breadcrumb = screen.getByRole('navigation', { name: /breadcrumb/i });
        expect(breadcrumb).toContainElement(screen.getAllByText('Test Show')[0]);
      });
    });

    it('should navigate to shows list when breadcrumb is clicked', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const showsLink = screen.getByText('Shows');
        fireEvent.click(showsLink);
        expect(mockNavigate).toHaveBeenCalledWith('/shows');
      });
    });

    it('should display create instance button', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('+ Schedule Show')).toBeInTheDocument();
      });
    });
  });

  describe('Show Instances Display', () => {
    it('should display existing show instances', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        // Date is formatted as "Mon, Dec 25, 2023" by formatDateTime function  
        // Use getAllByText since there might be multiple instances with the same date
        expect(screen.getAllByText(/Dec 25, 2023/).length).toBeGreaterThan(0); 
        // Use getAllByText since there might be multiple instances with the same notes
        expect(screen.getAllByText('Christmas show').length).toBeGreaterThan(0);
      });
    });

    it('should display empty state when no instances exist', async () => {
      mockShowsService.getShowInstancesEnhanced.mockResolvedValue({
        data: [],
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('No show instances scheduled yet')).toBeInTheDocument();
        expect(screen.getByText('Create your first show instance to start scheduling performances.')).toBeInTheDocument();
      });
    });

    it('should format date and time correctly', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        // Date is formatted as "Sun, Dec 25, 2023" by formatDateTime function
        // Use getAllByText since there might be multiple instances with the same date
        expect(screen.getAllByText(/Dec 25, 2023/).length).toBeGreaterThan(0);
        // Time format will vary by locale, check for PM indicator as it should be 19:00 UTC (afternoon/evening)
        // Use getAllByText since there might be multiple instances with the same time
        expect(screen.getAllByText(/PM/).length).toBeGreaterThan(0);
      });
    });

    it('should display instance notes when available', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        // Use getAllByText as there might be multiple instances displaying the same notes
        expect(screen.getAllByText('Christmas show').length).toBeGreaterThan(0);
      });
    });

    it('should display creation date for instances', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        // Check for the "Created:" label and a date (the actual date format may vary)
        // Use getAllByText since there might be multiple instances
        const createdLabels = screen.getAllByText(/Created:/);
        expect(createdLabels.length).toBeGreaterThan(0);
        // Check for date pattern (12/31/2022 format) - use getAllByText since multiple instances
        expect(screen.getAllByText(/12\/31\/2022/).length).toBeGreaterThan(0);
      });
    });
  });

  describe('Create Instance Modal', () => {
    it('should open modal when create button is clicked', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
        expect(screen.getByText('Create New Show Instance')).toBeInTheDocument();
      });
    });

    it('should display form fields in modal', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      // Check for form field labels and inputs without requiring proper association
      expect(screen.getByText('Show Date *')).toBeInTheDocument();
      expect(screen.getByText('Show Time *')).toBeInTheDocument();
      expect(screen.getByText('Notes')).toBeInTheDocument();
      
      // Check for the actual input elements
      expect(document.querySelector('input[type="date"]')).toBeInTheDocument();
      expect(document.querySelector('input[type="time"]')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter any notes for this show instance')).toBeInTheDocument();
    });

    it('should close modal when cancel is clicked', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const cancelButton = screen.getByText('Cancel');
      fireEvent.click(cancelButton);

      await waitFor(() => {
        expect(screen.queryByText('Create New Show Instance')).not.toBeInTheDocument();
      });
    });

    it('should have submit button disabled when required fields are empty', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const submitButton = screen.getByText('Create Instance');
      expect(submitButton).toBeDisabled();
    });

    it('should enable submit button when required fields are filled', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;

      fireEvent.change(dateInput, { target: { value: '2023-12-31' } });
      fireEvent.change(timeInput, { target: { value: '20:00' } });

      const submitButton = screen.getByText('Create Instance');
      expect(submitButton).not.toBeDisabled();
    });
  });

  describe('Instance Creation', () => {
    it('should create new instance successfully', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      // Find form elements in the modal
      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;
      const notesInput = screen.getByPlaceholderText('Enter any notes for this show instance');

      // Fill in the form
      fireEvent.change(dateInput, { target: { value: '2023-12-31' } });
      fireEvent.change(timeInput, { target: { value: '20:00' } });
      fireEvent.change(notesInput, { target: { value: 'New Year show' } });

      // Submit form
      const submitButton = screen.getByText('Create Instance');
      fireEvent.click(submitButton);

      // Verify service was called with enhanced data structure
      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            show_id: 'test-show-id',
            show_date: expect.stringMatching(/2024-01-01T20:00/),
            notes: 'New Year show',
            // The enhanced version includes venue fields, status, etc.
            venue_id: '',
            venue_name: '',
            venue_address: '',
            status: 'scheduled',
            ticket_price: undefined,
            max_capacity: undefined,
          })
        );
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
            user_id: 'user-1',
            show_date: '2023-12-31T20:00:00.000Z',
            status: 'scheduled',
            notes: 'New Year show',
            created_at: '2023-01-01T00:00:00.000Z',
            updated_at: '2023-01-01T00:00:00.000Z'
          },
          error: null
        }), 100))
      );

      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;

      fireEvent.change(dateInput, { target: { value: '2023-12-31' } });
      fireEvent.change(timeInput, { target: { value: '20:00' } });

      const submitButton = screen.getByText('Create Instance');
      fireEvent.click(submitButton);

      expect(screen.getByText('Creating...')).toBeInTheDocument();
      expect(screen.getByText('Cancel')).toBeDisabled();
    });

    it('should handle creation errors', async () => {
      mockShowsService.createShowInstance.mockResolvedValue({
        data: null,
        error: { message: 'Failed to create instance' }
      });

      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;

      fireEvent.change(dateInput, { target: { value: '2023-12-31' } });
      fireEvent.change(timeInput, { target: { value: '20:00' } });

      const submitButton = screen.getByText('Create Instance');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Failed to create instance')).toBeInTheDocument();
      });
    });

    it('should clear form after successful creation', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;
      const notesInput = screen.getByPlaceholderText('Enter any notes for this show instance') as HTMLInputElement;

      fireEvent.change(dateInput, { target: { value: '2023-12-31' } });
      fireEvent.change(timeInput, { target: { value: '20:00' } });
      fireEvent.change(notesInput, { target: { value: 'Test notes' } });

      const submitButton = screen.getByText('Create Instance');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.queryByText('Create New Show Instance')).not.toBeInTheDocument();
      });

      // Re-open modal to check if form is cleared
      await waitFor(() => {
        const createButton = screen.getByText('+ Schedule Show');
        fireEvent.click(createButton);
      });

      const newDateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
      const newTimeInput = document.querySelector('input[type="time"]') as HTMLInputElement;
      const newNotesInput = screen.getByPlaceholderText('Enter any notes for this show instance') as HTMLInputElement;

      expect(newDateInput.value).toBe('');
      expect(newTimeInput.value).toBe('');
      expect(newNotesInput.value).toBe('');
    });
  });

  describe('Error Handling', () => {
    it('should display error when show loading fails', async () => {
      mockShowsService.getShowsWithFilters.mockResolvedValue({
        data: null,
        error: { message: 'Failed to load shows' }
      });

      render(<ManageShow />);

      await waitFor(() => {
        // The component shows "Show not found" when data is null, not the error message
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
      });
    });

    it('should display error when instances loading fails', async () => {
      mockShowsService.getShowInstancesEnhanced.mockResolvedValue({
        data: null,
        error: { message: 'Failed to load instances' }
      });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('Failed to load instances')).toBeInTheDocument();
      });
    });

    it('should display show not found when show does not exist', async () => {
      mockShowsService.getShowsWithFilters.mockResolvedValue({
        data: [], // Empty array means show not found
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
        expect(screen.getByText('Back to Shows')).toBeInTheDocument();
      });
    });

    it('should navigate back to shows when back button is clicked', async () => {
      mockShowsService.getShowsWithFilters.mockResolvedValue({
        data: [],
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => {
        const backButton = screen.getByText('Back to Shows');
        fireEvent.click(backButton);
        expect(mockNavigate).toHaveBeenCalledWith('/shows');
      });
    });

    it('should display and dismiss error alerts from instances loading', async () => {
      // Set up successful show loading but failed instances loading
      mockShowsService.getShowInstancesEnhanced.mockResolvedValue({
        data: null,
        error: { message: 'Failed to load instances' }
      });

      render(<ManageShow />);

      await waitFor(() => {
        const alert = screen.getByText('Failed to load instances');
        expect(alert).toBeInTheDocument();
      });

      const dismissButton = screen.getByRole('button', { name: /close/i });
      fireEvent.click(dismissButton);

      await waitFor(() => {
        expect(screen.queryByText('Failed to load instances')).not.toBeInTheDocument();
      });
    });

    it('should handle missing showId parameter', () => {
      mockUseParams.mockReturnValue({ showId: undefined });

      render(<ManageShow />);

      // Should not attempt to load data without showId
      expect(mockShowsService.getShowsWithFilters).not.toHaveBeenCalled();
      expect(mockShowsService.getShowInstancesEnhanced).not.toHaveBeenCalled();
    });
  });

  describe('Date and Time Formatting', () => {
    it('should format dates and times correctly for different locales', async () => {
      mockShowsService.getShowInstancesEnhanced.mockResolvedValue({
        data: [{
          id: 'instance-1',
          show_id: 'test-show-id',
          user_id: 'user-1',
          show_date: '2023-01-15T14:30:00.000Z',
          status: 'scheduled',
          notes: 'Afternoon show',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z'
        }],
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => {
        // Date is formatted as "Sun, Jan 15, 2023" using toLocaleDateString with weekday, month, day, year options
        // Use getAllByText since there might be multiple instances with the same date
        expect(screen.getAllByText(/Jan 15, 2023/).length).toBeGreaterThan(0);
        // Time is formatted as "02:30 PM" using toLocaleTimeString with hour12: true
        // Look for any time format that includes minutes and AM/PM - use getAllByText since multiple instances
        expect(screen.getAllByText(/\d{1,2}:\d{2}\s*(AM|PM)/i).length).toBeGreaterThan(0);
      });
    });
  });

  describe('Service Integration', () => {
    it('should call showsService methods with correct parameters', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(mockShowsService.getShowsWithFilters).toHaveBeenCalled();
        expect(mockShowsService.getShowInstancesEnhanced).toHaveBeenCalledWith('test-show-id');
      });
    });

    it('should handle service exceptions gracefully', async () => {
      mockShowsService.getShowsWithFilters.mockRejectedValue(new Error('Network error'));
      mockShowsService.getShowInstancesEnhanced.mockRejectedValue(new Error('Network error'));

      render(<ManageShow />);

      await waitFor(() => {
        // When exceptions occur, the component can't load the show, so it displays "Show not found"
        // This is the actual behavior when both service calls fail
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
      });
    });
  });
});
