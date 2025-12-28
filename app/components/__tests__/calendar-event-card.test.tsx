// CalendarEventCard Component Tests
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarEventCard } from '../calendar-event-card';
import type { ShowEvent, PerformerAssignment } from '../../services/calendar-service';

// Helper to build a base event
const makeEvent = (overrides: Partial<ShowEvent> = {}): ShowEvent => {
  const basePerformers: PerformerAssignment[] = [
    { performerId: 'p1', performerName: 'Alice', stageName: 'Alice A', role: 'main', fee: 200, status: 'confirmed' },
    { performerId: 'p2', performerName: 'Bob', stageName: 'Bobby', role: 'supporting', fee: 150, status: 'pending', notes: 'Arrive early' }
  ];

  const now = new Date('2025-10-15T19:00:00Z');
  const later = new Date('2025-10-15T21:30:00Z'); // 2h30m

  return {
    id: 'evt-1',
    title: 'Evening Show',
    description: 'A fun evening variety show',
    startTime: now,
    endTime: later,
    venueId: 'v1',
    venueName: 'Grand Ballroom',
    venueAddress: '123 Main St, Los Angeles, CA',
    performerIds: ['p1', 'p2'],
    performers: basePerformers,
    producerId: 'user-1',
    status: 'confirmed',
    eventType: 'show',
    ticketPrice: 25,
    maxCapacity: 200,
    currentBookings: 50,
    tags: ['tag1', 'tag2', 'tag3', 'tag4'],
    notes: 'Bring props',
    createdAt: new Date('2025-10-01T10:00:00Z'),
    updatedAt: new Date('2025-10-10T15:30:00Z'),
    ...overrides
  } as ShowEvent;
};

describe('CalendarEventCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders basic event info with badges and pricing/fees', () => {
    const event = makeEvent();
    render(<CalendarEventCard event={event} />);

    // Title
    expect(screen.getByText('Evening Show')).toBeInTheDocument();

    // Status badge (uppercased in chip) and event type badge
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByText('SHOW')).toBeInTheDocument();

    // Date and duration line
    expect(screen.getByText(/⏱️ 2h 30min/)).toBeInTheDocument();

    // Venue
    expect(screen.getByText(/📍 Grand Ballroom/)).toBeInTheDocument();

    // Performers badges list (with role annotation for non-main)
    expect(screen.getByText('Alice A')).toBeInTheDocument();
    expect(screen.getByText('Bobby (supporting)')).toBeInTheDocument();

    // Tags are limited to first 3 with +n more
    expect(screen.getByText('#tag1')).toBeInTheDocument();
    expect(screen.getByText('#tag2')).toBeInTheDocument();
    expect(screen.getByText('#tag3')).toBeInTheDocument();
    expect(screen.getByText('+1 more')).toBeInTheDocument();

    // Pricing and total fees
    expect(screen.getByText('$25/ticket')).toBeInTheDocument();
    expect(screen.getByText('Fees: $350')).toBeInTheDocument();

    // Capacity and progress bar width (50/200 = 25%)
    expect(screen.getByText('Capacity: 50/200')).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', { hidden: true });
    expect(progress).toHaveStyle({ width: '25%' });
  });

  it('shows Private Event when ticketPrice is 0 or not provided', () => {
    const event1 = makeEvent({ ticketPrice: 0 });
    render(<CalendarEventCard event={event1} />);
    expect(screen.getByText('Private Event')).toBeInTheDocument();

    const event2 = makeEvent({ ticketPrice: undefined });
    render(<CalendarEventCard event={event2} />);
    expect(screen.getAllByText('Private Event').length).toBeGreaterThan(1);
  });

  it('does not render tags section in compact mode', () => {
    const event = makeEvent();
    render(<CalendarEventCard event={event} compact />);
    expect(screen.queryByText('#tag1')).not.toBeInTheDocument();
    expect(screen.getByText('Evening Show')).toBeInTheDocument();
  });

  it('does not render progress bar when currentBookings is missing or 0', () => {
    const event = makeEvent({ currentBookings: 0 });
    render(<CalendarEventCard event={event} />);
    expect(screen.getByText('Capacity: 0/200')).toBeInTheDocument();
    // No progress bar div rendered
    expect(screen.queryByRole('progressbar', { hidden: true })).not.toBeInTheDocument();
  });

  it('renders correct type color as border-left style', () => {
    const event = makeEvent({ eventType: 'rehearsal' });
    const { container } = render(<CalendarEventCard event={event} />);
    const card = container.querySelector('.card');
    // rehearsal -> warning color
    expect(card).toHaveStyle(
      // Uses CSS var names in inline style
      { borderLeft: expect.stringContaining('var(--bs-warning)') as any }
    );
  });

  it('renders status badge colors for various statuses', () => {
    const statuses: Array<ShowEvent['status']> = ['confirmed', 'draft', 'cancelled', 'completed'];
    const expectedClasses: Record<ShowEvent['status'], string> = {
      confirmed: 'bg-success',
      draft: 'bg-warning',
      cancelled: 'bg-danger',
      completed: 'bg-info'
    } as const;

    statuses.forEach((status) => {
      const event = makeEvent({ status, id: `evt-${status}` });
      render(<CalendarEventCard event={event} />);
      const badge = screen.getByText(status.toUpperCase());
      expect(badge).toHaveClass(expectedClasses[status]);
    });
  });

  it('opens modal on Details click and shows detailed info', async () => {
    const user = userEvent.setup();
    const event = makeEvent();
    render(<CalendarEventCard event={event} />);

    await user.click(screen.getByRole('button', { name: 'Details' }));

    // Modal content
    expect(screen.getByRole('heading', { name: 'Evening Show' })).toBeInTheDocument();
    expect(screen.getByText('Event Details')).toBeInTheDocument();
    // Type/status inside modal (not uppercased)
    expect(screen.getAllByText('show')[0]).toBeInTheDocument();
    expect(screen.getAllByText('confirmed')[0]).toBeInTheDocument();
    // Duration string reused (split across elements)
    const modal = screen.getByRole('dialog');
    expect(within(modal).getByText('Duration:')).toBeInTheDocument();
    expect(within(modal).getByText('2h 30min')).toBeInTheDocument();
    // Venue block
    expect(screen.getByText('Venue')).toBeInTheDocument();
    expect(screen.getByText('Grand Ballroom')).toBeInTheDocument();
    // Performers list with meta
    expect(within(modal).getByText('Alice A')).toBeInTheDocument();
    expect(within(modal).getByText(/main • confirmed • \$200/)).toBeInTheDocument();
    expect(within(modal).getByText('Bobby')).toBeInTheDocument();
    expect(within(modal).getByText(/supporting • pending • \$150/)).toBeInTheDocument();
    expect(within(modal).getByText('Arrive early')).toBeInTheDocument();
    // Booking info
    expect(screen.getByText('Booking Info')).toBeInTheDocument();
    expect(within(modal).getByText('Ticket Price:')).toBeInTheDocument();
    expect(within(modal).getByText('$25')).toBeInTheDocument();
    expect(within(modal).getByText('Capacity:')).toBeInTheDocument();
    expect(within(modal).getByText('50/200')).toBeInTheDocument();
    // Tags full list (no truncation in modal)
    expect(screen.getByText('#tag4')).toBeInTheDocument();
    // Notes
    expect(screen.getByText('Notes')).toBeInTheDocument();
    expect(screen.getByText('Bring props')).toBeInTheDocument();

    // Close
    const closeButtons = within(modal).getAllByRole('button', { name: 'Close' });
    await user.click(closeButtons[0]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('calls onEdit and onDelete callbacks from card actions', async () => {
    const user = userEvent.setup();
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    render(<CalendarEventCard event={makeEvent()} onEdit={onEdit} onDelete={onDelete} />);

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('calls onEdit from modal footer and closes the modal', async () => {
    const user = userEvent.setup();
    const onEdit = jest.fn();
    render(<CalendarEventCard event={makeEvent()} onEdit={onEdit} />);

    await user.click(screen.getByRole('button', { name: 'Details' }));
    const modal = screen.getByRole('dialog');
    await user.click(within(modal).getByRole('button', { name: 'Edit Event' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    // Modal should close
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('handles events with minimal fields (no performers, no venue, no tags)', async () => {
    const event = makeEvent({
      performers: [],
      performerIds: [],
      venueName: undefined,
      venueAddress: undefined,
      tags: [],
      ticketPrice: 0
    });

    render(<CalendarEventCard event={event} />);

    // No performers group
    expect(screen.queryByText('Performers:')).not.toBeInTheDocument();
    // No tags section on card
    expect(screen.queryByText(/#tag/)).not.toBeInTheDocument();
    // Private event label visible
    expect(screen.getByText('Private Event')).toBeInTheDocument();

    // Open modal and ensure venue block is omitted
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.queryByText('Venue')).not.toBeInTheDocument();
  });
});
