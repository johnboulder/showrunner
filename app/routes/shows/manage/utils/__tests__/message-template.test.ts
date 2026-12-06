import {
  DEFAULT_BOOKING_MESSAGE_TEMPLATE,
  DEFAULT_MESSAGE_TEMPLATE,
  formatCallTime,
  formatShowDateForMessage,
  formatShowDateOnly,
  formatShowTimeOnly,
  renderBookingMessage,
  renderGroupChatMessage,
} from '../message-template';

describe('message-template', () => {
  it('defines DEFAULT_MESSAGE_TEMPLATE', () => {
    expect(DEFAULT_MESSAGE_TEMPLATE).toBe(
      'Thanks for agreeing to do [Show]!\n\nWhen: [Date], [Time]\nWhere: [Address]\n\nCall time is [CallTime]!'
    );
  });

  it('defines DEFAULT_BOOKING_MESSAGE_TEMPLATE', () => {
    expect(DEFAULT_BOOKING_MESSAGE_TEMPLATE).toBe(
      'Hey! Are you interested in doing [Show] on [Date] at [Time]?'
    );
  });

  it('formatShowDateOnly formats date without time and returns raw string for invalid dates', () => {
    const formatted = formatShowDateOnly('2026-12-20T20:00:00Z');
    expect(formatted).toContain('2026');
    expect(formatted).not.toContain('at');
    expect(formatShowDateOnly('not-a-date')).toBe('not-a-date');
  });

  it('formatShowTimeOnly formats time and returns empty string for invalid dates', () => {
    const formatted = formatShowTimeOnly('2026-12-20T20:00:00');
    expect(formatted).toMatch(/8:00\s*PM/i);
    expect(formatShowTimeOnly('not-a-date')).toBe('');
  });

  it('formatCallTime calculates call time relative to show time with default 15 minutes and custom offsets', () => {
    expect(formatCallTime('2026-12-20T20:00:00')).toMatch(/7:45\s*PM/i);
    expect(formatCallTime('2026-12-20T20:00:00', 30)).toMatch(/7:30\s*PM/i);
    expect(formatCallTime('2026-12-20T20:00:00', 0)).toMatch(/8:00\s*PM/i);
    expect(formatCallTime('2026-12-20T00:10:00', 15)).toMatch(/11:55\s*PM/i);
    expect(formatCallTime('not-a-date')).toBe('');
  });

  it('formatShowDateForMessage formats a valid ISO date string into a readable date and time', () => {
    const formatted = formatShowDateForMessage('2026-12-20T20:00:00Z');
    expect(formatted).toContain('at');
    expect(formatted).toContain('2026');
    expect(formatShowDateForMessage('not-a-date')).toBe('not-a-date');
  });

  it('renderGroupChatMessage replaces [Show], [Date], [Time], [Address], [CallTime], and [TicketLink]', () => {
    const expectedDate = formatShowDateOnly('2026-12-20T20:00:00');
    const expectedTime = formatShowTimeOnly('2026-12-20T20:00:00');
    const expectedCallTime = formatCallTime('2026-12-20T20:00:00', 30);

    const result = renderGroupChatMessage(null, {
      showTitle: 'Friday Night Comedy',
      showDateIso: '2026-12-20T20:00:00',
      address: '  123 Main St  ',
      callTimeOffsetMinutes: 30,
      ticketUrl: 'https://tickets.example.com/fri',
    });

    expect(result).toBe(
      `Thanks for agreeing to do Friday Night Comedy!\n\nWhen: ${expectedDate}, ${expectedTime}\nWhere: 123 Main St\n\nCall time is ${expectedCallTime}!`
    );
  });

  it('renderGroupChatMessage defaults missing address to empty string and falls back when template is blank', () => {
    const expectedDate = formatShowDateOnly('2026-12-20T20:00:00');
    const expectedTime = formatShowTimeOnly('2026-12-20T20:00:00');
    const expectedCallTime = formatCallTime('2026-12-20T20:00:00', 15);

    expect(
      renderGroupChatMessage('   ', {
        showTitle: 'Saturday Showcase',
        showDateIso: '2026-12-20T20:00:00',
        address: null,
      })
    ).toBe(
      `Thanks for agreeing to do Saturday Showcase!\n\nWhen: ${expectedDate}, ${expectedTime}\nWhere: \n\nCall time is ${expectedCallTime}!`
    );

    expect(
      renderGroupChatMessage('[Show] [TicketLink]', {
        showTitle: 'Open Mic',
        showDateIso: '2026-12-20T20:00:00',
        ticketUrl: null,
      })
    ).toBe('Open Mic ');
  });

  it('renderBookingMessage uses DEFAULT_BOOKING_MESSAGE_TEMPLATE when template is null or blank', () => {
    const expectedDate = formatShowDateOnly('2026-12-20T20:00:00');
    const expectedTime = formatShowTimeOnly('2026-12-20T20:00:00');

    expect(
      renderBookingMessage(null, {
        showTitle: 'Friday Night Comedy',
        showDateIso: '2026-12-20T20:00:00',
      })
    ).toBe(`Hey! Are you interested in doing Friday Night Comedy on ${expectedDate} at ${expectedTime}?`);

    expect(
      renderBookingMessage('   ', {
        showTitle: 'Friday Night Comedy',
        showDateIso: '2026-12-20T20:00:00',
      })
    ).toBe(`Hey! Are you interested in doing Friday Night Comedy on ${expectedDate} at ${expectedTime}?`);
  });

  it('renderBookingMessage replaces [Show], [Date], [Time], [Address], [CallTime], [TicketLink], and optional [Performer]', () => {
    const expectedDate = formatShowDateOnly('2026-12-20T20:00:00');
    const expectedTime = formatShowTimeOnly('2026-12-20T20:00:00');
    const expectedCallTime = formatCallTime('2026-12-20T20:00:00', 20);

    const result = renderBookingMessage(
      'Hi [Performer]! [Show] on [Date] at [Time] @ [Address] (call [CallTime]). [TicketLink]',
      {
        performerName: 'Jane Roe',
        showTitle: 'Late Show',
        showDateIso: '2026-12-20T20:00:00',
        address: '456 Comedy Ave',
        callTimeOffsetMinutes: 20,
        ticketUrl: 'https://tickets.example.com/late',
      }
    );

    expect(result).toBe(
      `Hi Jane Roe! Late Show on ${expectedDate} at ${expectedTime} @ 456 Comedy Ave (call ${expectedCallTime}). https://tickets.example.com/late`
    );
  });
});
