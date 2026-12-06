import {
  DEFAULT_BOOKING_MESSAGE_TEMPLATE,
  DEFAULT_MESSAGE_TEMPLATE,
  formatShowDateForMessage,
  renderBookingMessage,
  renderGroupChatMessage,
} from '../message-template';

describe('message-template', () => {
  it('defines DEFAULT_MESSAGE_TEMPLATE', () => {
    expect(DEFAULT_MESSAGE_TEMPLATE).toBe('Reminder: [Show] on [Date]');
  });

  it('formats a valid ISO date string into a readable date and time', () => {
    const formatted = formatShowDateForMessage('2026-12-20T20:00:00Z');
    expect(formatted).toContain('at');
    expect(formatted).toContain('2026');
  });

  it('returns raw input when date is invalid', () => {
    expect(formatShowDateForMessage('not-a-date')).toBe('not-a-date');
  });

  it('replaces [Date], [Show], and [TicketLink] including multiple occurrences', () => {
    const result = renderGroupChatMessage(
      'Hey! [Show] is on [Date]. Tickets: [TicketLink] (Again: [Show] on [Date])',
      {
        showTitle: 'Friday Night Comedy',
        showDateIso: '2026-12-20T20:00:00Z',
        ticketUrl: 'https://tickets.example.com/fri',
      }
    );
    const expectedDate = formatShowDateForMessage('2026-12-20T20:00:00Z');
    expect(result).toBe(
      `Hey! Friday Night Comedy is on ${expectedDate}. Tickets: https://tickets.example.com/fri (Again: Friday Night Comedy on ${expectedDate})`
    );
  });

  it('replaces [TicketLink] with empty string when ticketUrl is null, undefined, or whitespace', () => {
    expect(
      renderGroupChatMessage('[Show] [TicketLink]', {
        showTitle: 'Open Mic',
        showDateIso: '2026-12-20T20:00:00Z',
        ticketUrl: null,
      })
    ).toBe('Open Mic ');

    expect(
      renderGroupChatMessage('[Show] [TicketLink]', {
        showTitle: 'Open Mic',
        showDateIso: '2026-12-20T20:00:00Z',
        ticketUrl: '   ',
      })
    ).toBe('Open Mic ');
  });

  it('falls back to DEFAULT_MESSAGE_TEMPLATE when template is empty or whitespace', () => {
    const expectedDate = formatShowDateForMessage('2026-12-20T20:00:00Z');
    expect(
      renderGroupChatMessage('   ', {
        showTitle: 'Saturday Showcase',
        showDateIso: '2026-12-20T20:00:00Z',
      })
    ).toBe(`Reminder: Saturday Showcase on ${expectedDate}`);
  });

  it('defines DEFAULT_BOOKING_MESSAGE_TEMPLATE', () => {
    expect(DEFAULT_BOOKING_MESSAGE_TEMPLATE).toBe(
      'Hey [Performer], you are booked for [Show] on [Date] ([Time]).'
    );
  });

  it('renderBookingMessage uses DEFAULT_BOOKING_MESSAGE_TEMPLATE when template is null', () => {
    const expectedDate = formatShowDateForMessage('2026-12-20T20:00:00Z');
    expect(
      renderBookingMessage(null, {
        performerName: 'John Doe',
        showTitle: 'Friday Night Comedy',
        showDateIso: '2026-12-20T20:00:00Z',
        performanceTime: '15m',
      })
    ).toBe(`Hey John Doe, you are booked for Friday Night Comedy on ${expectedDate} (15m).`);
  });

  it('renderBookingMessage replaces all occurrences of [Performer], [Date], [Show], [Time], and [TicketLink]', () => {
    const expectedDate = formatShowDateForMessage('2026-12-20T20:00:00Z');
    const result = renderBookingMessage(
      'Hi [Performer]! [Show] on [Date] for [Time]. Link: [TicketLink] ([Performer] / [Show] / [Date] / [Time] / [TicketLink])',
      {
        performerName: 'Jane Roe',
        showTitle: 'Late Show',
        showDateIso: '2026-12-20T20:00:00Z',
        performanceTime: '12m',
        ticketUrl: 'https://tickets.example.com/late',
      }
    );
    expect(result).toBe(
      `Hi Jane Roe! Late Show on ${expectedDate} for 12m. Link: https://tickets.example.com/late (Jane Roe / Late Show / ${expectedDate} / 12m / https://tickets.example.com/late)`
    );
  });

  it('renderBookingMessage handles missing/null ticketUrl and missing performanceTime cleanly', () => {
    const expectedDate = formatShowDateForMessage('2026-12-20T20:00:00Z');
    expect(
      renderBookingMessage(undefined, {
        performerName: 'Alex',
        showTitle: 'Open Mic',
        showDateIso: '2026-12-20T20:00:00Z',
        ticketUrl: null,
        performanceTime: null,
      })
    ).toBe(`Hey Alex, you are booked for Open Mic on ${expectedDate} (10m).`);

    expect(
      renderBookingMessage('[Performer] [TicketLink]', {
        performerName: 'Alex',
        showTitle: 'Open Mic',
        showDateIso: '2026-12-20T20:00:00Z',
        ticketUrl: null,
      })
    ).toBe('Alex ');
  });
});
