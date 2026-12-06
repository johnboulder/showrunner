export const DEFAULT_MESSAGE_TEMPLATE =
  'Thanks for agreeing to do [Show]!\n\nWhen: [Date], [Time]\nWhere: [Address]\n\nCall time is [CallTime]!';

export const DEFAULT_BOOKING_MESSAGE_TEMPLATE =
  'Hey! Are you interested in doing [Show] on [Date] at [Time]?';

export function formatShowDateOnly(showDateIso: string): string {
  const date = new Date(showDateIso);
  if (Number.isNaN(date.getTime())) {
    return showDateIso;
  }
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShowTimeOnly(showDateIso: string): string {
  const date = new Date(showDateIso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatCallTime(showDateIso: string, offsetMinutes = 15): string {
  const date = new Date(showDateIso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const safeOffset = Number.isFinite(offsetMinutes) && offsetMinutes >= 0 ? offsetMinutes : 15;
  const callDate = new Date(date.getTime() - safeOffset * 60_000);
  return callDate.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatShowDateForMessage(showDateIso: string): string {
  const date = new Date(showDateIso);
  if (Number.isNaN(date.getTime())) {
    return showDateIso;
  }
  return `${formatShowDateOnly(showDateIso)} at ${formatShowTimeOnly(showDateIso)}`;
}

export interface GroupChatMessageVars {
  showTitle: string;
  showDateIso: string;
  address?: string | null;
  callTimeOffsetMinutes?: number | null;
  ticketUrl?: string | null;
}

export interface BookingMessageVars {
  showTitle: string;
  showDateIso: string;
  address?: string | null;
  callTimeOffsetMinutes?: number | null;
  ticketUrl?: string | null;
  performerName?: string;
  performanceTime?: string | null;
}

function applyCommonTemplateVars(source: string, vars: GroupChatMessageVars): string {
  const formattedDate = formatShowDateOnly(vars.showDateIso);
  const formattedTime = formatShowTimeOnly(vars.showDateIso);
  const address = vars.address?.trim() ?? '';
  const callTime = formatCallTime(vars.showDateIso, vars.callTimeOffsetMinutes ?? 15);
  const ticketLink = vars.ticketUrl?.trim() ?? '';

  return source
    .replaceAll('[Date]', formattedDate)
    .replaceAll('[Time]', formattedTime)
    .replaceAll('[Show]', vars.showTitle)
    .replaceAll('[Address]', address)
    .replaceAll('[CallTime]', callTime)
    .replaceAll('[TicketLink]', ticketLink);
}

export function renderGroupChatMessage(
  template: string | null | undefined,
  vars: GroupChatMessageVars
): string {
  const source = template && template.trim().length > 0 ? template : DEFAULT_MESSAGE_TEMPLATE;
  return applyCommonTemplateVars(source, vars);
}

/**
 * Renders a booking message from a template, falling back
 * to `DEFAULT_BOOKING_MESSAGE_TEMPLATE` when the template is null or blank.
 */
export function renderBookingMessage(
  template: string | null | undefined,
  vars: BookingMessageVars
): string {
  const source =
    template && template.trim().length > 0 ? template : DEFAULT_BOOKING_MESSAGE_TEMPLATE;
  let rendered = applyCommonTemplateVars(source, vars);
  if (vars.performerName !== undefined) {
    rendered = rendered.replaceAll('[Performer]', vars.performerName);
  }
  return rendered;
}
