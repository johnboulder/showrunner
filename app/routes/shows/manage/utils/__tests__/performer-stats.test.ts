import {
  isDroppedStatus,
  isConfirmedStatus,
  toUiBookingStatus,
  cycleDbBookingStatus,
  computePerformerStatsMap,
  type StatsBookingRow,
} from '../performer-stats';

describe('performer-stats utilities', () => {
  it('classifies and cycles booking statuses', () => {
    expect(isDroppedStatus('dropped')).toBe(true);
    expect(isDroppedStatus('cancelled')).toBe(true);
    expect(isDroppedStatus('declined')).toBe(true);
    expect(isDroppedStatus('pending')).toBe(false);

    expect(isConfirmedStatus('confirmed')).toBe(true);
    expect(isConfirmedStatus('completed')).toBe(true);
    expect(isConfirmedStatus('pending')).toBe(false);

    expect(toUiBookingStatus('pending')).toBe('unconfirmed');
    expect(toUiBookingStatus('confirmed')).toBe('confirmed');
    expect(toUiBookingStatus('cancelled')).toBe('dropped');

    expect(cycleDbBookingStatus('pending')).toBe('confirmed');
    expect(cycleDbBookingStatus('confirmed')).toBe('dropped');
    expect(cycleDbBookingStatus('dropped')).toBe('pending');
    expect(cycleDbBookingStatus('cancelled')).toBe('pending');
  });

  it('computes bookedCount, confirmedCount, dropCount, and lastBookedDate while ignoring backups', () => {
    const rows: StatsBookingRow[] = [
      { performer_id: 'p1', booking_status: 'confirmed', performance_role: null, show_id: 's1', show_date: '2026-01-06T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'pending', performance_role: 'feature', show_id: 's2', show_date: '2026-03-02T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'dropped', performance_role: null, show_id: 's1', show_date: '2026-04-06T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'cancelled', performance_role: null, show_id: 's2', show_date: '2026-02-03T20:00:00Z' },
      { performer_id: 'p1', booking_status: 'pending', performance_role: 'backup', show_id: 's1', show_date: '2026-05-04T20:00:00Z' },
    ];

    const allMap = computePerformerStatsMap(rows);
    expect(allMap.get('p1')).toEqual({
      performerId: 'p1',
      bookedCount: 2,
      confirmedCount: 1,
      dropCount: 2,
      lastBookedDate: '2026-03-02T20:00:00Z',
    });

    const show1Map = computePerformerStatsMap(rows, 's1');
    expect(show1Map.get('p1')).toEqual({
      performerId: 'p1',
      bookedCount: 1,
      confirmedCount: 1,
      dropCount: 1,
      lastBookedDate: '2026-01-06T20:00:00Z',
    });
  });
});
