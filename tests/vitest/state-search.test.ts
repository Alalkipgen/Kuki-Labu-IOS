import { describe, expect, it } from 'vitest';
import { expandScope, expandedIn, searchView, snippetParts } from '../../src/state/search.ts';
import type { SearchRecord } from '../../src/domain/searchService.ts';
import type { BookInfo } from '../../src/models/hymn.ts';

const books: BookInfo[] = [
  { id: 'houbungla', title: 'Houbungla', edition: null, rightsStatus: 'fixture', hymnCount: 2 },
  { id: 'ladeilhen', title: 'Ladeilhen', edition: null, rightsStatus: 'fixture', hymnCount: 1 },
];
const row = (bookId: string, number: number, title: string): SearchRecord => ({
  index: { summary: { id: `${bookId}-${number}`, bookId, number, title, firstLine: title }, title, first: title, writer: '', body: title },
  lines: [title],
});
const records = [row('houbungla', 1, 'zorble glint'), row('houbungla', 2, 'tumble pebble'), row('ladeilhen', 1, 'zorble glint')];

describe('search screen orchestration', () => {
  it('handles numeric and abbreviated book searches before text', () => {
    expect(searchView(records, books, {}, '1').hits.map((hit) => hit.summary.bookId)).toEqual(['houbungla', 'ladeilhen']);
    expect(searchView(records, books, {}, 'HB 1').hits.map((hit) => hit.summary.bookId)).toEqual(['houbungla']);
    expect(searchView(records, books, {}, 'LDL 1').hits.map((hit) => hit.summary.bookId)).toEqual(['ladeilhen']);
    expect(searchView(records, books, {}, '1', 'ladeilhen').hits.map((hit) => hit.summary.bookId)).toEqual(['ladeilhen']);
  });
  it('composes exact, no-space, filter and suggestion results', () => {
    expect(searchView(records, books, {}, 'zorble').hits).toHaveLength(2);
    expect(searchView(records, books, {}, 'zorble', 'houbungla').hits).toHaveLength(1);
    expect(searchView(records, books, {}, 'zorbleglint').hits.map((hit) => hit.tier)).toEqual([5, 5]);
    expect(searchView(records, books, {}, 'zorbld').suggestion).toBe('zorble');
    expect(searchView(records, books, {}, '  ').hits).toHaveLength(0);
  });
  it('constructs safe text and highlight runs from overlapping UTF-16 spans', () => {
    expect(snippetParts('abcdef', [{ start: 2, endExclusive: 4 }, { start: 3, endExclusive: 5 }]))
      .toEqual([{ text: 'ab', match: false }, { text: 'cd', match: true }, { text: 'e', match: true }, { text: 'f', match: false }]);
  });
});

describe('"Show all" scope', () => {
  it('keeps a group open only for the query and book filter it was opened in', () => {
    const shown = { scope: expandScope('jesu', ''), groups: ['LYRICS' as const] };
    expect(expandedIn(shown, expandScope('jesu', ''))).toEqual(['LYRICS']);
    expect(expandedIn(shown, expandScope('jesu ', ''))).toEqual([]);
    expect(expandedIn(shown, expandScope('pathen', ''))).toEqual([]);
    expect(expandedIn(shown, expandScope('jesu', 'houbungla'))).toEqual([]);
    // A query and filter can never pass for another pair.
    expect(expandScope('a', '')).not.toBe(expandScope('', 'a'));
  });
});
