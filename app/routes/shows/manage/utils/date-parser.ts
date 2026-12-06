export interface ParsedInlineDate {
  isoDate: string;
  hasExplicitTime: boolean;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

interface ParsedTime {
  hour: number;
  minute: number;
  hasExplicitTime: boolean;
  datePart: string;
}

function extractTrailingTime(trimmed: string): ParsedTime | null {
  const timeMatch = trimmed.match(
    /\s+(?:(\d{1,2}):(\d{2})(?:\s*(am|pm))?|(\d{1,2})\s*(am|pm))$/i
  );
  if (!timeMatch) {
    return { hour: 20, minute: 0, hasExplicitTime: false, datePart: trimmed };
  }

  const rawHour = Number(timeMatch[1] ?? timeMatch[4]);
  const rawMinute = timeMatch[2] ? Number(timeMatch[2]) : 0;
  const meridiem = (timeMatch[3] ?? timeMatch[5])?.toLowerCase();

  if (rawMinute < 0 || rawMinute > 59) {
    return null;
  }

  let hour = rawHour;
  if (meridiem) {
    if (rawHour < 1 || rawHour > 12) {
      return null;
    }
    if (meridiem === 'am') {
      hour = rawHour === 12 ? 0 : rawHour;
    } else {
      hour = rawHour === 12 ? 12 : rawHour + 12;
    }
  } else if (rawHour < 0 || rawHour > 23) {
    return null;
  }

  return {
    hour,
    minute: rawMinute,
    hasExplicitTime: true,
    datePart: trimmed.slice(0, timeMatch.index).trim(),
  };
}

function parseDatePart(datePart: string): { year: number; month: number; day: number } | null {
  const isoMatch = datePart.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3]),
    };
  }

  const slashMatch = datePart.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (slashMatch) {
    const rawYear = slashMatch[3];
    const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
    return {
      year,
      month: Number(slashMatch[1]),
      day: Number(slashMatch[2]),
    };
  }

  const namedMatch = datePart.match(/^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/i);
  if (namedMatch) {
    const month = MONTH_MAP[namedMatch[1].toLowerCase()];
    if (!month) {
      return null;
    }
    return {
      year: Number(namedMatch[3]),
      month,
      day: Number(namedMatch[2]),
    };
  }

  return null;
}

/**
 * Parses an inline show date string (e.g. `2026-12-20`, `12/20/2026 8:00 PM`,
 * `Dec 20, 2026 9:15 PM`) into a UTC ISO string and whether time was explicit.
 * Defaults to 20:00 local time when no time is provided.
 */
export function parseInlineShowDate(input: string): ParsedInlineDate | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const timeInfo = extractTrailingTime(trimmed);
  if (!timeInfo) {
    return null;
  }

  const dateCoords = parseDatePart(timeInfo.datePart);
  if (!dateCoords) {
    return null;
  }

  const { year, month, day } = dateCoords;
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const d = new Date(year, month - 1, day, timeInfo.hour, timeInfo.minute, 0, 0);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }

  return {
    isoDate: d.toISOString(),
    hasExplicitTime: timeInfo.hasExplicitTime,
  };
}
