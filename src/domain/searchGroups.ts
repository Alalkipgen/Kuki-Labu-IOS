// Search groups: preserve Android group ordering and per-group cap (W-4).
import { TIER_TITLE, TIER_FIRST_LINE, TIER_LINE, TIER_WRITER, TIER_NO_SPACE } from './searchRank.ts';
export type SearchGroup = 'NUMBER' | 'TITLES' | 'LYRICS' | 'WRITER' | 'NO_SPACE';
export const CAP = 25;
const ORDER: readonly SearchGroup[] = ['NUMBER', 'TITLES', 'LYRICS', 'WRITER', 'NO_SPACE'];
export function groupOf(tier: number): SearchGroup {
  switch (tier) {
    case TIER_TITLE: return 'TITLES';
    case TIER_FIRST_LINE: case TIER_LINE: return 'LYRICS';
    case TIER_WRITER: return 'WRITER';
    case TIER_NO_SPACE: return 'NO_SPACE';
    default: return tier <= 0 ? 'NUMBER' : 'LYRICS';
  }
}
export function of<T extends { tier: number }>(hits: readonly T[]): [SearchGroup, T[]][] {
  const groups = new Map<SearchGroup, T[]>();
  for (const hit of hits) { const key = groupOf(hit.tier), rows = groups.get(key); if (rows) rows.push(hit); else groups.set(key, [hit]); }
  return ORDER.flatMap((group) => { const hits = groups.get(group); return hits ? [[group, hits] as [SearchGroup, T[]]] : []; });
}
export function visible<T>(rows: readonly T[], expanded: boolean): readonly T[] {
  return expanded || rows.length <= CAP ? rows : rows.slice(0, CAP);
}
