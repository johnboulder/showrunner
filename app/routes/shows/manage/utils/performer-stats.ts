export type UiBookingStatus = 'unconfirmed' | 'confirmed' | 'dropped';
export type DbBookingStatus = 'pending' | 'confirmed' | 'dropped' | 'declined' | 'cancelled' | 'completed';

export interface StatsBookingRow {
  performer_id: string;
  booking_status: DbBookingStatus;
  performance_role?: string | null;
  show_id: string;
  show_date: string;
}

export interface PerformerStats {
  performerId: string;
  bookedCount: number;
  confirmedCount: number;
  dropCount: number;
  lastBookedDate: string | null;
}

export function isDroppedStatus(status: string): boolean {
  return status === 'dropped' || status === 'cancelled' || status === 'declined';
}

export function isConfirmedStatus(status: string): boolean {
  return status === 'confirmed' || status === 'completed';
}

export function toUiBookingStatus(status: string): UiBookingStatus {
  if (isDroppedStatus(status)) return 'dropped';
  if (isConfirmedStatus(status)) return 'confirmed';
  return 'unconfirmed';
}

export function cycleDbBookingStatus(current: string): 'pending' | 'confirmed' | 'dropped' {
  const uiStatus = toUiBookingStatus(current);
  if (uiStatus === 'unconfirmed') return 'confirmed';
  if (uiStatus === 'confirmed') return 'dropped';
  return 'pending';
}

export function computePerformerStatsMap(
  rows: StatsBookingRow[],
  scopeShowId?: string
): Map<string, PerformerStats> {
  const map = new Map<string, PerformerStats>();

  for (const row of rows) {
    if (row.performance_role === 'backup') continue;
    if (scopeShowId && row.show_id !== scopeShowId) continue;

    let entry = map.get(row.performer_id);
    if (!entry) {
      entry = {
        performerId: row.performer_id,
        bookedCount: 0,
        confirmedCount: 0,
        dropCount: 0,
        lastBookedDate: null,
      };
      map.set(row.performer_id, entry);
    }

    if (isDroppedStatus(row.booking_status)) {
      entry.dropCount += 1;
    } else {
      entry.bookedCount += 1;
      if (isConfirmedStatus(row.booking_status)) {
        entry.confirmedCount += 1;
      }
      if (
        !entry.lastBookedDate ||
        new Date(row.show_date).getTime() > new Date(entry.lastBookedDate).getTime()
      ) {
        entry.lastBookedDate = row.show_date;
      }
    }
  }

  return map;
}
