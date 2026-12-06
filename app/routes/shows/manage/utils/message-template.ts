export const DEFAULT_MESSAGE_TEMPLATE = 'Reminder: [Show] on [Date]';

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
