import { describe, expect, it } from 'vitest';
import { search, searchIgnoringSpaces, snippetLines } from '../../src/domain/searchService';
import { searchPhrase } from '../../src/domain/searchIndex';
const row = (bookId: string, number: number, body: string, lines: string[]) => ({
  index: { summary: { id: 'same', bookId, number, title: lines[0], firstLine: lines[1] },
    title: lines[0].toLowerCase(), first: lines[1].toLowerCase(), writer: '', body }, lines,
});
describe('search service', () => {
  it('prefers the first line and strips repeat marks for snippets', () => {
    const lines = snippetLines('Another title', 'Alpha sample', [['Verse (2) sample']], null);
    expect(lines[2]).toBe('Verse sample');
    expect(search([row('a', 1, 'another title alpha sample verse sample', lines)], 'sample', {}))
      .toMatchObject([{ tier: 2, matchedLine: 'Alpha sample', matchedSpans: [{ start: 6, endExclusive: 12 }] }]);
  });
  it('respects selected-book fallback even when phrase matches another book', () => {
    const records = [row('a', 1, 'alpha beta', ['other', 'other']), row('b', 1, 'alpha gap beta', ['other', 'other'])];
    expect(search(records, 'alpha beta', {}, 'b').map(({ summary }) => summary.bookId)).toEqual(['b']);
    expect(searchPhrase(records.map(({ index }) => index), 'alpha beta', 'a')).toHaveLength(1);
  });
  it('no-space search preserves keys, exclusions and inclusive-to-exclusive spans', () => {
    const records = [row('a', 1, 'ignored', ['Alpha beta', 'other']), row('b', 1, 'ignored', ['Alpha beta', 'other'])];
    const found = searchIgnoringSpaces(records, 'alphabeta', {}, null, [{ bookId: 'a', number: 1 }]);
    expect(found).toMatchObject([{ summary: { bookId: 'b', number: 1 }, tier: 5, matchedLine: 'Alpha beta', matchedSpans: [{ start: 0, endExclusive: 10 }] }]);
  });
  it('drops snippet data beyond Android 150-result cap', () => {
    const records = Array.from({ length: 151 }, (_, i) => row('a', i + 1, 'sample title', ['Sample title', 'other']));
    const found = search(records, 'sample', {});
    expect(found).toHaveLength(151); expect(found[149].matchedLine).toBe('Sample title');
    expect(found[150]).toMatchObject({ matchedLine: null, matchedSpans: [] });
  });
});
