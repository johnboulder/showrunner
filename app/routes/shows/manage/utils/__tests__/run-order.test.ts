import type { ShowInstancePerformer } from '~/services/shows-service';
import { formatRunOrder } from '../run-order';

const makePerformer = (
  id: string,
  position: number,
  overrides: Partial<ShowInstancePerformer> = {}
): ShowInstancePerformer => ({
  id,
  show_instance_id: 'inst-1',
  performer_id: `perf-${id}`,
  position,
  performance_role: null,
  booking_status: 'confirmed',
  payment_currency: 'USD',
  payment_status: 'unpaid',
  performance_time: '10m',
  invited_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  performer_profile: {
    id: `perf-${id}`,
    user_id: '',
    stage_name: `Performer ${id}`,
    specialties: [],
  },
  ...overrides,
});

describe('formatRunOrder', () => {
  it('formats active performers in ascending position order even when input is unsorted', () => {
    const input = [
      makePerformer('2', 2, {
        performance_time: '15m',
        performer_profile: { id: 'p2', user_id: '', stage_name: 'Bob', specialties: [] },
      }),
      makePerformer('1', 0, {
        performance_time: '10m',
        performer_profile: { id: 'p1', user_id: '', stage_name: 'Alice', specialties: [] },
      }),
    ];

    expect(formatRunOrder(input)).toBe('Alice - 10m\nBob - 15m');
  });

  it('does not mutate the input array', () => {
    const second = makePerformer('2', 1);
    const first = makePerformer('1', 0);
    const input = [second, first];

    formatRunOrder(input);

    expect(input[0]).toBe(second);
    expect(input[1]).toBe(first);
  });

  it('uses DEFAULT_PERFORMANCE_TIME ("10m") when performance_time is undefined, null, or blank', () => {
    const input = [
      makePerformer('1', 0, { performance_time: undefined }),
      makePerformer('2', 1, { performance_time: null as unknown as string }),
      makePerformer('3', 2, { performance_time: '   ' }),
    ];

    expect(formatRunOrder(input)).toBe(
      'Performer 1 - 10m\nPerformer 2 - 10m\nPerformer 3 - 10m'
    );
  });

  it('uses custom defaultTime when performance_time is unset, and falls back to "10m" if defaultTime is blank', () => {
    const input = [makePerformer('1', 0, { performance_time: '' })];

    expect(formatRunOrder(input, '7m')).toBe('Performer 1 - 7m');
    expect(formatRunOrder(input, '   ')).toBe('Performer 1 - 10m');
  });

  it('excludes dropped, cancelled, and declined performers', () => {
    const input = [
      makePerformer('1', 0, { booking_status: 'confirmed' }),
      makePerformer('2', 1, { booking_status: 'dropped' }),
      makePerformer('3', 2, { booking_status: 'cancelled' }),
      makePerformer('4', 3, { booking_status: 'declined' }),
      makePerformer('5', 4, { booking_status: 'pending' }),
    ];

    expect(formatRunOrder(input)).toBe('Performer 1 - 10m\nPerformer 5 - 10m');
  });

  it('excludes backup performers', () => {
    const input = [
      makePerformer('1', 0, { performance_role: null }),
      makePerformer('2', 1, { performance_role: 'backup' }),
    ];

    expect(formatRunOrder(input)).toBe('Performer 1 - 10m');
  });

  it('falls back to "Unnamed Performer" when stage_name is missing or blank', () => {
    const input = [
      makePerformer('1', 0, { performer_profile: undefined }),
      makePerformer('2', 1, {
        performer_profile: { id: 'p2', user_id: '', stage_name: '   ', specialties: [] },
      }),
    ];

    expect(formatRunOrder(input)).toBe('Unnamed Performer - 10m\nUnnamed Performer - 10m');
  });

  it('returns empty string when input is empty or contains only dropped/backup entries', () => {
    expect(formatRunOrder([])).toBe('');
    expect(
      formatRunOrder([
        makePerformer('1', 0, { booking_status: 'dropped' }),
        makePerformer('2', 1, { performance_role: 'backup' }),
      ])
    ).toBe('');
  });
});
