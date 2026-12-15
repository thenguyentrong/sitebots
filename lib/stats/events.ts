// What the comparison pages count. Only these names are accepted, and only daily totals are kept:
// no address, no cookie, nothing that could tell one visitor from another (privacy page, section 2).

export const STAT_EVENTS = ['bipeds_view', 'compare_view', 'preset_buyNow', 'preset_research', 'preset_site', 'preset_clear', 'csv_download', 'print'] as const;
export type StatEvent = (typeof STAT_EVENTS)[number];

export const isStatEvent = (value: string): value is StatEvent => (STAT_EVENTS as readonly string[]).includes(value);

/** Sends one count and forgets it. It reads nothing from the browser, and the route filters crawlers. */
export function countEvent(event: StatEvent): void {
  try {
    if (typeof navigator === 'undefined' || !navigator.sendBeacon) return;
    navigator.sendBeacon('/api/stats', event);
  } catch {
    // Counting must never break the page.
  }
}
