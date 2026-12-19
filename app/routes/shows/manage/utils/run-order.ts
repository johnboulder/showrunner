import type { ShowInstancePerformer } from '~/services/shows-service';
import { DEFAULT_PERFORMANCE_TIME } from './performance-time';
import { isDroppedStatus } from './performer-stats';

/**
 * Formats active lineup performers into a newline-delimited run order string
 * (e.g. "Claire Sundbye - 10m"), sorted by `position` ascending.
 * Excludes dropped performers and backups.
 */
export function formatRunOrder(
  performers: ShowInstancePerformer[],
  defaultTime: string = DEFAULT_PERFORMANCE_TIME
): string {
  const fallbackTime = defaultTime.trim() || DEFAULT_PERFORMANCE_TIME;

  return [...performers]
    .filter((p) => p.performance_role !== 'backup' && !isDroppedStatus(p.booking_status))
    .sort((a, b) => a.position - b.position)
    .map((p) => {
      const name = p.performer_profile?.stage_name?.trim() || 'Unnamed Performer';
      const time = p.performance_time?.trim() || fallbackTime;
      return `${name} - ${time}`;
    })
    .join('\n');
}
