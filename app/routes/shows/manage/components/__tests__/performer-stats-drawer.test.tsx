import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PerformerStatsDrawer } from '../performer-stats-drawer';
import type { PerformerProfile } from '~/services/performer-service';
import type { StatsBookingRow } from '../../utils/performer-stats';

const makePerformer = (id: string, stageName: string): PerformerProfile => ({
  id,
  userId: null,
  stageName,
  specialties: [],
  experienceLevel: 'beginner',
  currency: 'USD',
  availabilityStatus: 'available',
  location: {},
  socialLinks: {},
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
});

describe('PerformerStatsDrawer', () => {
  const performers: PerformerProfile[] = [
    makePerformer('p1', 'Claire Sundbye'),
    makePerformer('p2', 'Jarrell Scott Barnes'),
    makePerformer('p3', 'Andy Fleming'),
  ];

  const bookingHistory: StatsBookingRow[] = [
    { performer_id: 'p1', booking_status: 'confirmed', performance_role: null, show_id: 'show-1', show_date: '2026-01-06T20:00:00Z' },
    { performer_id: 'p1', booking_status: 'confirmed', performance_role: null, show_id: 'show-2', show_date: '2026-03-02T20:00:00Z' },
    { performer_id: 'p2', booking_status: 'dropped', performance_role: null, show_id: 'show-1', show_date: '2026-02-03T20:00:00Z' },
    { performer_id: 'p2', booking_status: 'dropped', performance_role: null, show_id: 'show-2', show_date: '2026-04-06T20:00:00Z' },
    { performer_id: 'p3', booking_status: 'pending', performance_role: null, show_id: 'show-1', show_date: '2026-05-04T20:00:00Z' },
  ];

  it('defaults to All Org Shows scope sorted by Booked descending and switches to This Show', async () => {
    const user = userEvent.setup();
    render(
      <PerformerStatsDrawer
        show={true}
        onHide={jest.fn()}
        performers={performers}
        bookingHistory={bookingHistory}
        currentShowId="show-1"
        currentShowTitle="Saturday Comedy"
      />
    );

    const rows = screen.getAllByRole('row').slice(1); // skip header
    // Claire has 2 bookings (show-1 + show-2)
    expect(within(rows[0]).getByText('Claire Sundbye')).toBeInTheDocument();
    expect(within(rows[0]).getAllByRole('cell')[1]).toHaveTextContent('2');

    // Switch scope to This Show -> Claire drops from 2 to 1
    await user.click(screen.getByRole('button', { name: /This Show/i }));
    const claireRow = screen.getByText('Claire Sundbye').closest('tr')!;
    expect(within(claireRow).getAllByRole('cell')[1]).toHaveTextContent('1');
  });

  it('sorts by column headers and filters by search query', async () => {
    const user = userEvent.setup();
    render(
      <PerformerStatsDrawer
        show={true}
        onHide={jest.fn()}
        performers={performers}
        bookingHistory={bookingHistory}
        currentShowId="show-1"
        currentShowTitle="Saturday Comedy"
      />
    );

    // Sort by Dropped -> Jarrell (2 drops) first
    await user.click(screen.getByRole('button', { name: /Dropped/i }));
    const rowsByDrop = screen.getAllByRole('row').slice(1);
    expect(within(rowsByDrop[0]).getByText('Jarrell Scott Barnes')).toBeInTheDocument();

    // Sort by Stage Name -> Andy Fleming first (asc)
    await user.click(screen.getByRole('button', { name: /Stage Name/i }));
    const rowsByName = screen.getAllByRole('row').slice(1);
    expect(within(rowsByName[0]).getByText('Andy Fleming')).toBeInTheDocument();

    // Search filters rows
    await user.type(screen.getByPlaceholderText(/Search performers/i), 'Jarrell');
    const filteredRows = screen.getAllByRole('row').slice(1);
    expect(filteredRows).toHaveLength(1);
    expect(within(filteredRows[0]).getByText('Jarrell Scott Barnes')).toBeInTheDocument();

    // Empty search result
    await user.clear(screen.getByPlaceholderText(/Search performers/i));
    await user.type(screen.getByPlaceholderText(/Search performers/i), 'Nonexistent');
    expect(screen.getByText(/No matching performers found/i)).toBeInTheDocument();

    // Clear search and toggle Last Booked + reverse direction
    await user.clear(screen.getByPlaceholderText(/Search performers/i));
    await user.click(screen.getByRole('button', { name: /Last Booked/i }));
    await user.click(screen.getByRole('button', { name: /Last Booked/i }));
    await user.click(screen.getByRole('button', { name: /Confirmed/i }));
  });

  it('renders Edit and Delete actions for external performers when canEditPerformers is true, and hides them for auth-linked performers', async () => {
    const user = userEvent.setup();
    const onEditPerformer = jest.fn();
    const onDeletePerformer = jest.fn();
    const mixedPerformers: PerformerProfile[] = [
      makePerformer('p1', 'External Comic'),
      { ...makePerformer('p2', 'Auth Comic'), userId: 'auth-user-1' },
    ];

    render(
      <PerformerStatsDrawer
        show={true}
        onHide={jest.fn()}
        performers={mixedPerformers}
        bookingHistory={[]}
        currentShowId="show-1"
        currentShowTitle="Saturday Comedy"
        canEditPerformers={true}
        onEditPerformer={onEditPerformer}
        onDeletePerformer={onDeletePerformer}
      />
    );

    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    const editBtn = screen.getByRole('button', { name: 'Edit External Comic' });
    const deleteBtn = screen.getByRole('button', { name: 'Delete External Comic' });
    expect(screen.queryByRole('button', { name: 'Edit Auth Comic' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Auth Comic' })).not.toBeInTheDocument();

    await user.click(editBtn);
    expect(onEditPerformer).toHaveBeenCalledWith(mixedPerformers[0]);

    await user.click(deleteBtn);
    expect(onDeletePerformer).toHaveBeenCalledWith(mixedPerformers[0]);
  });
});
