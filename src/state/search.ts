// Search-screen composition: Android number, text, compact-line and suggestion rules.
import { of as shortName } from '../domain/bookShortName.ts';
import { suggest } from '../domain/didYouMean.ts';
import { parse } from '../domain/numberJump.ts';
import { text as normalize } from '../domain/normalize.ts';
import type { SearchGroup } from '../domain/searchGroups.ts';
import { search, searchIgnoringSpaces, type DisplayHit, type SearchRecord } from '../domain/searchService.ts';
import type { BookInfo } from '../models/hymn.ts';

function matchesCode(book: BookInfo, code: string): boolean {
  const id = book.id.toLowerCase(), title = book.title.toLowerCase();
  if (id === code || title === code || shortName(book.id, book.title).toLowerCase() === code) return true;
  // The reader accepts Android's two-letter shorthand for its three canonical books.
  return (code === 'hb' && (id.startsWith('houbung') || title.startsWith('houbung'))) ||
    (code === 'ld' && (id.startsWith('ladeilhen') || title.startsWith('ladeilhen'))) ||
    (code === 'lc' && (id.startsWith('lachom') || title.startsWith('lachom')));
}

export interface SearchView { hits: DisplayHit[]; suggestion: string | null; number: number | null }
export function searchView(records: readonly SearchRecord[], books: readonly BookInfo[], variants: Record<string, string>,
  raw: string, bookId: string | null = null): SearchView {
  const number = parse(raw);
  if (number) {
    const eligible = books.filter((book) => (!bookId || book.id === bookId) && (!number.bookCode || matchesCode(book, number.bookCode)));
    const ids = new Set(eligible.map((book) => book.id));
    const hits = records.filter(({ index }) => ids.has(index.summary.bookId) && index.summary.number === number.number)
      .map(({ index }) => ({ summary: index.summary, tier: 0, matchedLine: null, matchedSpans: [] }));
    return { hits, suggestion: null, number: number.number };
  }
  if (!raw.trim()) return { hits: [], suggestion: null, number: null };
  const exact = search(records, raw, variants, bookId);
  const extra = searchIgnoringSpaces(records, raw, variants, bookId, exact.map(({ summary }) => summary));
  const hits = [...exact, ...extra];
  let suggestion: string | null = null;
  if (!hits.length && normalize(raw, variants).length >= 3) {
    const words = new Set(records.flatMap(({ index }) => index.body.split(' ').filter(Boolean)));
    suggestion = suggest(raw, words, variants);
  }
  return { hits, suggestion, number: null };
}

// Display matched snippets without injecting HTML. Merge overlaps and respect UTF-16 offsets.
export function snippetParts(line: string, spans: readonly { start: number; endExclusive: number }[]): { text: string; match: boolean }[] {
  const result: { text: string; match: boolean }[] = [];
  let cursor = 0;
  for (const span of [...spans].sort((a, b) => a.start - b.start || a.endExclusive - b.endExclusive)) {
    const start = Math.max(cursor, 0, span.start), end = Math.min(line.length, span.endExclusive);
    if (start >= end) continue;
    if (start > cursor) result.push({ text: line.slice(cursor, start), match: false });
    result.push({ text: line.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < line.length) result.push({ text: line.slice(cursor), match: false });
  return result;
}

// "Show all" opens a group only for the query and book filter it was pressed in: any new query or
// filter shows every group collapsed again, capped at 25 rows.
export interface ShownGroups { scope: string; groups: readonly SearchGroup[] }
export const expandScope = (query: string, book: string): string => `${book}\n${query}`;
export function expandedIn(shown: ShownGroups, scope: string): readonly SearchGroup[] {
  return shown.scope === scope ? shown.groups : [];
}
