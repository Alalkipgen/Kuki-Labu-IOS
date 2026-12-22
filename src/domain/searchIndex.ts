// Search index: in-memory phrase and loosened-token ranking, matched to fixture FTS5.
// Number, no-space, snippets and grouping are separate Android search features.
import type { HymnSummary } from '../models/hymn';
import { looseningTokens, matchedLyrics, rank, type Candidate, type SearchHit } from './searchRank.ts';

export interface SearchDocument {
  summary: HymnSummary;
  title: string;
  first: string;
  writer: string;
  body: string;
}
function occurrences(body: string, term: string): number {
  let n = 0, i = -1;
  while ((i = body.indexOf(term, i + 1)) >= 0) n++;
  return n;
}
export function averageTrigrams(lengths: readonly number[]): number {
  return lengths.reduce((sum, value) => sum + value, 0) / lengths.length || 1;
}
export function searchPhrase(documents: readonly SearchDocument[], query: string, bookId: string | null = null): SearchHit[] {
  if (query.length < 3 || !documents.length) return [];
  let terms = [query];
  const candidatesInBook = bookId === null ? documents : documents.filter((row) => row.summary.bookId === bookId);
  let matches = candidatesInBook.filter((row) => row.body.includes(query));
  if (!matches.length) {
    terms = looseningTokens(query);
    if (terms.length < 2) return [];
    matches = candidatesInBook.filter((row) => terms.every((term) => row.body.includes(term)));
  }
  if (!matches.length) return [];
  const lengths = documents.map((row) => Math.max(0, [...row.body].length - 2));
  const average = averageTrigrams(lengths);
  const idfs = terms.map((term) => {
    const count = documents.filter((row) => row.body.includes(term)).length;
    return Math.max(1e-6, Math.log((documents.length - count + 0.5) / (count + 0.5)));
  });
  const candidates: Candidate[] = matches.map((row) => {
    const length = Math.max(0, [...row.body].length - 2);
    const score = -terms.reduce((sum, term, i) => {
      const frequency = occurrences(row.body, term);
      return sum + idfs[i] * (frequency * 2.2 / (frequency + 1.2 * (0.25 + 0.75 * length / average)));
    }, 0);
    return { summary: row.summary, normalizedTitle: row.title, normalizedFirstLine: row.first,
      normalizedWriter: row.writer, matchedLine: matchedLyrics(row.body, query, row.writer), ftsScore: score };
  });
  return rank(candidates, query);
}
