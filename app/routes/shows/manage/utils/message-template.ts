export const DEFAULT_MESSAGE_TEMPLATE = 'Reminder: [Show] on [Date]';
export const DEFAULT_BOOKING_MESSAGE_TEMPLATE =
  'Hey [Performer], you are booked for [Show] on [Date] ([Time]).';

export function formatShowDateForMessage(showDateIso: string): string {
  const date = new Date(showDateIso);
  if (Number.isNaN(date.getTime())) {
    return showDateIso;
  }
  const datePart = date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} at ${timePart}`;
}

export interface GroupChatMessageVars {
  showTitle: string;
  showDateIso: string;
  ticketUrl?: string | null;
}

export function renderGroupChatMessage(
  template: string | null | undefined,
  vars: GroupChatMessageVars
): string {
  const source = template && template.trim().length > 0 ? template : DEFAULT_MESSAGE_TEMPLATE;
  const formattedDate = formatShowDateForMessage(vars.showDateIso);
  const ticketLink = vars.ticketUrl?.trim() ?? '';

  return source
    .replaceAll('[Date]', formattedDate)
    .replaceAll('[Show]', vars.showTitle)
    .replaceAll('[TicketLink]', ticketLink);
}

export interface BookingMessageVars {
  performerName: string;
  showTitle: string;
  showDateIso: string;
  performanceTime?: string | null;
  ticketUrl?: string | null;
}

/**
 * Renders an individual performer booking message from a template, falling back
 * to `DEFAULT_BOOKING_MESSAGE_TEMPLATE` when the template is null or blank.
 */
export function renderBookingMessage(
  template: string | null | undefined,
  vars: BookingMessageVars
): string {
  const source =
    template && template.trim().length > 0 ? template : DEFAULT_BOOKING_MESSAGE_TEMPLATE;
  const formattedDate = formatShowDateForMessage(vars.showDateIso);
  const time = vars.performanceTime?.trim() || '10m';
  const ticketLink = vars.ticketUrl?.trim() ?? '';

  return source
    .replaceAll('[Performer]', vars.performerName)
    .replaceAll('[Date]', formattedDate)
    .replaceAll('[Show]', vars.showTitle)
    .replaceAll('[Time]', time)
    .replaceAll('[TicketLink]', ticketLink);
}
