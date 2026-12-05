export const DEFAULT_PERFORMANCE_TIME = '10m';

/**
 * Parses a performance time string into total minutes.
 * Valid formats: "{n}", "{n}m" (minutes), or "{n}h" (hours), where n is a non-negative integer.
 * Returns 0 for invalid or empty inputs.
 */
export function parsePerformanceTime(value: string): number {
  const trimmed = value.trim();
  const match = /^(\d+)([mh])?$/.exec(trimmed);
  if (!match) return 0;
  const amount = parseInt(match[1], 10);
  return match[2] === 'h' ? amount * 60 : amount;
}

/**
 * Normalizes a positive performance time input into canonical "{n}m" or "{n}h" form.
 * Bare positive integers like "10" normalize to "10m".
 * Returns null for empty, zero, or invalid inputs so callers can revert to the previous value.
 */
export function normalizePerformanceTime(value: string): string | null {
  const trimmed = value.trim();
  const match = /^(\d+)([mh])?$/.exec(trimmed);
  if (!match) return null;
  const amount = parseInt(match[1], 10);
  if (amount <= 0) return null;
  const unit = match[2] ?? 'm';
  return `${amount}${unit}`;
}

/**
 * Formats a total number of minutes into a human-readable runtime string.
 * 0 → "0h", <60 → "{n}m", exact hours → "{n}h", else → "{n}h {m}m"
 */
export function formatTotalRuntime(totalMinutes: number): string {
  if (totalMinutes === 0) return '0h';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
