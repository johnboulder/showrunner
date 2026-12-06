export function getShowsNavTarget(isProducer: boolean, isPerformer: boolean): string {
  if (isPerformer && !isProducer) return '/shows/performing';
  return '/shows/producing';
}
