// Search service: Android phrase, no-space and snippet orchestration (W-4).
import type { EntryKey } from '../models/hymn.ts';
import { text as normalize } from './normalize.ts';
import { strip } from './repeatMarks.ts';
import { searchPhrase, type SearchDocument } from './searchIndex.ts';
import { TIER_FIRST_LINE, TIER_NO_SPACE, type SearchHit } from './searchRank.ts';
import * as noSpace from './noSpaceSearch.ts';
import * as snippet from './snippet.ts';

export const SNIPPET_LIMIT = 150;
export interface SearchRecord { index: SearchDocument; lines: string[] | null }
export interface DisplayHit extends SearchHit { matchedSpans: snippet.Span[] }
const keyOf = (key: EntryKey): string => JSON.stringify([key.bookId, key.number]);
export function snippetLines(title: string, firstLine: string, verses: string[][], chorus: string[] | null): string[] {
  return [title, firstLine, ...verses.flat().map(strip), ...(chorus ?? []).map(strip)];
}
export function search(records: readonly SearchRecord[], rawQuery: string, variants: Record<string, string>, bookId: string | null = null): DisplayHit[] {
  const query = normalize(rawQuery, variants);
  const hits = searchPhrase(records.map(({ index }) => index), query, bookId);
  const byKey = new Map(records.map((record) => [keyOf(record.index.summary), record]));
  return hits.map((hit, position) => {
    const lines = byKey.get(keyOf(hit.summary))?.lines;
    if (position >= SNIPPET_LIMIT || !lines) return { ...hit, matchedLine: null, matchedSpans: [] };
    const found = (hit.tier >= TIER_FIRST_LINE ? snippet.find(lines.slice(1), rawQuery, variants) : null)
      ?? snippet.find(lines, rawQuery, variants);
    return { ...hit, matchedLine: found?.line ?? null, matchedSpans: found?.spans ?? [] };
  });
}
export function searchIgnoringSpaces(records: readonly SearchRecord[], rawQuery: string, variants: Record<string, string>, bookId: string | null = null, exclude: EntryKey[] = []): DisplayHit[] {
  const query = noSpace.compactQuery(normalize(rawQuery, variants));
  if (query === null) return [];
  const available = records.filter((record) => record.lines !== null);
  const byKey = new Map(available.map((record) => [keyOf(record.index.summary), record]));
  const entries = available.map((record) => noSpace.entryOf(record.index.summary, record.lines!, variants));
  return noSpace.matches(entries, query, bookId, exclude).map((entry, position) => {
    const lines = byKey.get(keyOf(entry.summary))?.lines;
    const found = position < SNIPPET_LIMIT && lines ? noSpace.snippet(lines, rawQuery, variants) : null;
    return { summary: entry.summary, tier: TIER_NO_SPACE, matchedLine: found?.line ?? null,
      matchedSpans: found?.spans.map(([start, end]) => ({ start, endExclusive: end + 1 })) ?? [] };
  });
}
