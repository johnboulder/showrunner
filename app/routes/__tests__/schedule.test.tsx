import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock CalendarEventCard to simplify assertions
jest.mock('../../components/calendar-event-card', () => ({
  CalendarEventCard: ({ event }: any) => (
    <div data-testid="event-card">
      <span>{event.title}</span>
    </div>
  ),
}));

// Make ProtectedRoute a pass-through to focus on route behavior
jest.mock('../../components/protected-route', () => ({
  ProtectedRoute: ({ children }: any) => <>{children}</>,
}));

// RoleContext mock with adjustable permission for SHOW_CREATE
let mockAllowCreate = true;
jest.mock('../../contexts/role-context', () => {
  const PERMISSIONS = {
    SHOW_CREATE: { resource: 'shows', action: 'create' },
    CALENDAR_VIEW_ALL: { resource: 'calendar', action: 'view' },
  };
  return {
    PERMISSIONS,
    useRole: () => ({
      hasPermission: (perm: any) => {
        if (perm && perm.resource === 'shows' && perm.action === 'create') return mockAllowCreate;
        return true; // allow others by default
      },
    }),
  };
});

// Mock calendarService methods
const mockGetEvents = jest.fn();
const mockGetVenues = jest.fn();
const mockCreateEvent = jest.fn();
jest.mock('../../services/calendar-service', () => ({
  calendarService: {
    getEvents: (...args: any[]) => mockGetEvents(...args),
    getVenues: (...args: any[]) => mockGetVenues(...args),
    createEvent: (...args: any[]) => mockCreateEvent(...args),
  },
}));

// Import after mocks
import SchedulePage from '../schedule';

const makeDate = (iso: string) => new Date(iso);

const EVENTS = [
  {
    id: '1',
    title: 'Corporate Holiday Party',
    startTime: makeDate('2025-10-15T19:00:00'),
    endTime: makeDate('2025-10-15T22:00:00'),
    performerIds: [],
    producerId: 'u1',
    status: 'confirmed',
    eventType: 'show',
    tags: [],
    createdAt: makeDate('2025-10-01T10:00:00'),
    updatedAt: makeDate('2025-10-10T15:30:00'),
  },
  {
    id: '2',
    title: 'Birthday Party - Smith Family',
    startTime: makeDate('2025-10-18T14:00:00'),
    endTime: makeDate('2025-10-18T16:00:00'),
    performerIds: [],
    producerId: 'u1',
    status: 'confirmed',
    eventType: 'show',
    tags: [],
    createdAt: makeDate('2025-09-28T11:00:00'),
    updatedAt: makeDate('2025-10-08T09:15:00'),
  },
  {
    id: '3',
    title: 'Rehearsal - Holiday Show',
    startTime: makeDate('2025-10-14T18:00:00'),
    endTime: makeDate('2025-10-14T20:00:00'),
    performerIds: [],
    producerId: 'u1',
    status: 'confirmed',
    eventType: 'rehearsal',
    tags: [],
    createdAt: makeDate('2025-10-05T14:00:00'),
    updatedAt: makeDate('2025-10-10T16:45:00'),
  },
] as any[];

const VENUES = [
  { id: 'venue-1', name: 'Grand Ballroom Hotel' },
  { id: 'venue-2', name: 'Studio Space Downtown' },
  { id: 'venue-3', name: 'Community Center Hall' },
] as any[];

const setupDefaultMocks = () => {
  mockGetEvents.mockResolvedValue({ data: EVENTS, error: null });
  mockGetVenues.mockResolvedValue({ data: VENUES, error: null });
  mockCreateEvent.mockResolvedValue({ data: { id: 'new', ...EVENTS[0] }, error: null });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAllowCreate = true;
  setupDefaultMocks();
});

describe('schedule route', () => {
  it('shows loading then renders events and tab counts', async () => {
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(new Date('2025-10-16T12:00:00Z').getTime());

    render(<SchedulePage />);

    // Loading state visible
    expect(screen.getByText('Loading events...')).toBeInTheDocument();

    // Then events list
    expect(await screen.findAllByTestId('event-card')).toHaveLength(3);

    // Tab counts reflect computed lists (await to avoid race)
    expect(await screen.findByText('Calendar (3)')).toBeInTheDocument();

    nowSpy.mockRestore();
  });

  it('renders venue filters from service and applies filters on change', async () => {
    render(<SchedulePage />);

    // Wait initial load
    expect(await screen.findAllByTestId('event-card')).toHaveLength(3);

    // Wait for filter checkboxes to be present
    await screen.findByLabelText('Meeting');

    // Toggle event type: Meeting
    await userEvent.click(screen.getByLabelText('Meeting'));

    await waitFor(() => {
      const last = mockGetEvents.mock.calls.at(-1)?.[0];
      expect(last.eventTypes).toEqual(['meeting']);
    });

    // Toggle status: Cancelled (adds to default ['confirmed','draft'])
    await userEvent.click(screen.getByLabelText('Cancelled'));

    await waitFor(() => {
      const last = mockGetEvents.mock.calls.at(-1)?.[0];
      expect(last.statuses).toEqual(expect.arrayContaining(['confirmed', 'draft', 'cancelled']));
    });

    // Venue checkboxes present and toggle one
    const venueCheckbox = await screen.findByLabelText('Grand Ballroom Hotel');
    expect(venueCheckbox).toBeInTheDocument();
    await userEvent.click(venueCheckbox);

    await waitFor(() => {
      const last = mockGetEvents.mock.calls.at(-1)?.[0];
      expect(last.venueIds).toEqual(['venue-1']);
    });

    // Clear Filters button resets
    await userEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));

    await waitFor(() => {
      const last = mockGetEvents.mock.calls.at(-1)?.[0];
      expect(last.eventTypes).toBeUndefined();
      expect(last.venueIds).toBeUndefined();
      expect(last.statuses).toEqual(['confirmed', 'draft']);
    });

    // Check checkbox states reset visually
    expect((screen.getByLabelText('Meeting') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('Cancelled') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('Grand Ballroom Hotel') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('Draft') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Confirmed') as HTMLInputElement).checked).toBe(true);
  });

  it('refresh button triggers refetch', async () => {
    render(<SchedulePage />);

    expect(await screen.findAllByTestId('event-card')).toHaveLength(3);

    const initialCalls = mockGetEvents.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => expect(mockGetEvents.mock.calls.length).toBeGreaterThan(initialCalls));
  });

  it('hides New Event button when user lacks create permission', async () => {
    mockAllowCreate = false;
    render(<SchedulePage />);

    // Load done
    await screen.findAllByTestId('event-card');

    expect(screen.queryByRole('button', { name: 'New Event' })).not.toBeInTheDocument();
  });

  it('opens create modal, creates event successfully, shows success and refetches', async () => {
    render(<SchedulePage />);

    await screen.findAllByTestId('event-card');

    const initialCalls = mockGetEvents.mock.calls.length;

    // Open modal
    await userEvent.click(screen.getByRole('button', { name: 'New Event' }));

    // Modal content present
    expect(await screen.findByText('Create New Event')).toBeInTheDocument();

    // Fill title only (start/end have defaults)
    const title = screen.getByPlaceholderText('Enter event title');
    await userEvent.type(title, 'My Event');

    await userEvent.click(screen.getByRole('button', { name: 'Create Event' }));

    // Wait until create service is called to ensure flow completed
    await waitFor(() => expect(mockCreateEvent).toHaveBeenCalled());

    // Success alert appears and modal closes
    expect(await screen.findByText('Event created successfully!')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Create New Event')).not.toBeInTheDocument());

    // Service called with provided title
    expect(mockCreateEvent.mock.calls[0][0].title).toBe('My Event');

    // Refetch performed (relative to initial)
    await waitFor(() => expect(mockGetEvents.mock.calls.length).toBeGreaterThan(initialCalls));
  });

  it('shows error when create event fails and keeps modal open', async () => {
    mockCreateEvent.mockResolvedValueOnce({ data: null, error: { message: 'Failed to create event' } });

    render(<SchedulePage />);
    await screen.findAllByTestId('event-card');

    await userEvent.click(screen.getByRole('button', { name: 'New Event' }));
    expect(await screen.findByText('Create New Event')).toBeInTheDocument();

    const title = screen.getByPlaceholderText('Enter event title');
    await userEvent.type(title, 'Bad Event');

    await userEvent.click(screen.getByRole('button', { name: 'Create Event' }));

    // Error alert shows in page and modal remains
    expect(await screen.findByText('Failed to create event')).toBeInTheDocument();
    expect(screen.getByText('Create New Event')).toBeInTheDocument();
  });

  it('renders "No events found" when the service returns empty list', async () => {
    mockGetEvents.mockResolvedValueOnce({ data: [], error: null });

    render(<SchedulePage />);

    expect(await screen.findByText('No events found')).toBeInTheDocument();
  });
});

