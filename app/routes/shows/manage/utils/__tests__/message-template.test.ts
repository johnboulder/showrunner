import {
  DEFAULT_MESSAGE_TEMPLATE,
  formatShowDateForMessage,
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
});
