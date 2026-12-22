// Search ranking: Android SearchRank.kt tier and score ordering.
import type { HymnSummary } from '../models/hymn';

export interface Candidate {
  summary: HymnSummary;
  normalizedTitle: string;
  normalizedFirstLine: string;
  normalizedWriter: string;
  matchedLine: string | null;
  ftsScore: number;
}
export interface SearchHit { summary: HymnSummary; tier: number; matchedLine: string | null }
export const TIER_TITLE = 1, TIER_FIRST_LINE = 2, TIER_LINE = 3, TIER_WRITER = 4, TIER_NO_SPACE = 5;
const edgeSpace = /^[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+|[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/g;
const endSpace = /[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/;
export function tierOf(candidate: Candidate, query: string): number {
  const q = query.replace(edgeSpace, '');
  if (!q) return TIER_LINE;
  if (candidate.normalizedTitle.includes(q)) return TIER_TITLE;
  if (candidate.normalizedFirstLine.includes(q)) return TIER_FIRST_LINE;
  if (candidate.normalizedWriter.includes(q) && candidate.matchedLine === null) return TIER_WRITER;
  return TIER_LINE;
}
export function lyricText(body: string, writer: string): string {
  return writer && body.endsWith(writer) ? body.slice(0, -writer.length).replace(endSpace, '') : body;
}
export function matchedLyrics(body: string, query: string, writer = ''): string | null {
  const terms = query.split(' ').filter((token) => token.length >= 3);
  if (!terms.length) return null;
  const lyrics = lyricText(body, writer);
  return terms.some((token) => lyrics.includes(token)) ? lyrics : null;
}
export function looseningTokens(query: string): string[] {
  return [...new Set(query.split(' ').filter((token) => token.length >= 3))];
}
export function rank(candidates: readonly Candidate[], query: string): SearchHit[] {
  return candidates.map((c) => ({ hit: { summary: c.summary, tier: tierOf(c, query), matchedLine: c.matchedLine }, score: c.ftsScore }))
    .sort((a, b) => a.hit.tier - b.hit.tier || a.score - b.score).map(({ hit }) => hit);
}
