// History days: Android boundaries and stable group order (W-4).
export type HistoryDay = 'TODAY' | 'YESTERDAY' | 'EARLIER';
type Millis = number | bigint;
export function dayOf(viewedAt: Millis, startOfToday: Millis, startOfYesterday: Millis): HistoryDay {
  return viewedAt >= startOfToday ? 'TODAY' : viewedAt >= startOfYesterday ? 'YESTERDAY' : 'EARLIER';
}
export function group<T extends { viewedAt: Millis }>(items: readonly T[], startOfToday: Millis, startOfYesterday: Millis): { day: HistoryDay; items: T[] }[] {
  const groups = new Map<HistoryDay, T[]>();
  for (const item of items) {
    const day = dayOf(item.viewedAt, startOfToday, startOfYesterday);
    const existing = groups.get(day);
    if (existing) existing.push(item); else groups.set(day, [item]);
  }
  const result: { day: HistoryDay; items: T[] }[] = [];
  for (const day of ['TODAY', 'YESTERDAY', 'EARLIER'] as const) {
    const entries = groups.get(day); if (entries) result.push({ day, items: entries });
  }
  return result;
}
