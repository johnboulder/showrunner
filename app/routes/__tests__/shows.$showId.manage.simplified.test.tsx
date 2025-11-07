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
    getShowsWithFilters: jest.fn(),
    getShowInstancesEnhanced: jest.fn(),
    getVenues: jest.fn(),
    createShowInstance: jest.fn(),
    updateShowInstance: jest.fn(),
    assignPerformer: jest.fn(),
    getPerformers: jest.fn(),
    updatePerformerAssignment: jest.fn(),
    removePerformerAssignment: jest.fn(),
  },
}));

// Mock ProtectedRoute
jest.mock('../../components/ProtectedRoute', () => {
  return {
    ProtectedRoute: ({ children }: { children: React.ReactNode }) => <div data-testid="protected-route">{children}</div>
  };
});

// Mock react-bootstrap components
jest.mock('react-bootstrap', () => {
  const MockComponent = ({ children, ...props }: any) => {
    if (props.show === false) return null;
    return children;
  };

  // Add sub-components to MockComponent
  MockComponent.Body = MockComponent;
  MockComponent.Header = MockComponent;
  MockComponent.Footer = MockComponent;
  MockComponent.Title = MockComponent;
  MockComponent.Text = MockComponent;
  MockComponent.Link = MockComponent;
  MockComponent.Item = MockComponent;

  return {
    Container: MockComponent,
    Row: MockComponent,
    Col: MockComponent,
    Card: MockComponent,
    Button: MockComponent,
    Alert: MockComponent,
    Spinner: MockComponent,
    Form: MockComponent,
    Modal: MockComponent,
    Tab: MockComponent,
    Tabs: MockComponent,
    Nav: MockComponent,
    Badge: MockComponent,
    ListGroup: MockComponent,
    Breadcrumb: MockComponent,
    InputGroup: MockComponent,
    ButtonGroup: MockComponent,
    OverlayTrigger: ({ children }: any) => children,
    Tooltip: MockComponent,
    Offcanvas: MockComponent,
    Dropdown: MockComponent,
    Toast: MockComponent,
    Popover: MockComponent,
    Collapse: MockComponent,
    Accordion: MockComponent,
    Table: MockComponent,
    Pagination: MockComponent
  };
});

const mockUseParams = useParams as jest.MockedFunction<typeof useParams>;
const mockUseNavigate = useNavigate as jest.MockedFunction<typeof useNavigate>;
const mockShowsService = showsService as jest.Mocked<typeof showsService>;

describe('ManageShow Route - Simplified', () => {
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
        title: 'Test Comedy Show',
        notes: 'A test show for comedy',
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
        notes: 'Holiday show',
        performers: [{
          id: 'perf-1',
          show_instance_id: 'instance-1',
          performer_id: 'performer-1',
          performer_name: 'John Comedian',
          performance_order: 1,
          set_duration_minutes: 10,
          role: 'headliner',
          status: 'confirmed',
          created_at: '2023-01-01T00:00:00.000Z',
          updated_at: '2023-01-01T00:00:00.000Z'
        }],
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });

    mockShowsService.getVenues.mockResolvedValue({
      data: [{
        id: 'venue-1',
        name: 'Comedy Club',
        address: '123 Laugh St',
        city: 'Comedy City',
        state: 'CC',
        contact_email: 'book@comedyclub.com'
      }],
      error: null
    });

    mockShowsService.createShowInstance.mockResolvedValue({
      data: {
        id: 'new-instance',
        show_id: 'test-show-id',
        user_id: 'user-1',
        show_date: '2023-12-31T20:00:00.000Z',

        notes: 'New Year show',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      },
      error: null
    });

    mockShowsService.getPerformers.mockResolvedValue({
      data: [{
        id: 'performer-1',
        user_id: 'user-1',
        name: 'John Comedian',
        bio: 'Comedian',
        website_url: 'http://johncomedian.com',
        social_media: undefined,
        preferred_contact_method: 'email',
        status: 'active',
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }],
      error: null
    });
  });

  describe('Basic Functionality', () => {
    it('should display show title and instances', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getAllByText('Test Comedy Show')[0]).toBeInTheDocument();
        expect(screen.getByText('Holiday show')).toBeInTheDocument();
        expect(screen.getByText('John Comedian')).toBeInTheDocument();
      });
    });

    it('should show add new instance card', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('Add New')).toBeInTheDocument();
        expect(screen.getByText('Create a new performance')).toBeInTheDocument();
      });
    });

    it('should handle show not found', async () => {
      mockShowsService.getShowsWithFilters.mockResolvedValue({
        data: [],
        error: null
      });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('Show not found.')).toBeInTheDocument();
        expect(screen.getByText('Back to Shows')).toBeInTheDocument();
      });
    });

    it('should display performers tab', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        const performersTab = screen.getByText('Performers');
        expect(performersTab).toBeInTheDocument();
        
        fireEvent.click(performersTab);
        expect(screen.getByText('Performer Management')).toBeInTheDocument();
      });
    });

    it('should show performer status correctly', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('confirmed')).toBeInTheDocument(); // performer status
      });
    });
  });

  describe('Instance Creation', () => {
    it('should create new instance when add new card is clicked', async () => {
      render(<ManageShow />);

      // Find and click the "Add New" card
      const addNewCard = await screen.findByText('Add New');
      fireEvent.click(addNewCard);

      // Verify that createShowInstance was called
      await waitFor(() => {
        expect(mockShowsService.createShowInstance).toHaveBeenCalledWith({
          show_id: 'test-show-id',
          show_date: expect.any(String),
          notes: ''
        });
      });
    });

    it('should display add new card correctly', async () => {
      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText('Add New')).toBeInTheDocument();
        expect(screen.getByText('Create a new performance')).toBeInTheDocument();
      });
    });
  });



  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      mockShowsService.getShowsWithFilters.mockResolvedValue({
        data: null,
        error: { message: 'Failed to load show' }
      });

      render(<ManageShow />);

      await waitFor(() => {
        expect(screen.getByText(/Show not found/)).toBeInTheDocument();
      });
    });
  });
});