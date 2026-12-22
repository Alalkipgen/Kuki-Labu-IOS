import { describe, expect, it } from 'vitest';
import { compact, compactQuery, entryOf, matches, snippet } from '../../src/domain/noSpaceSearch';
import type { HymnSummary } from '../../src/models/hymn';

const summary = (bookId: string, number: number): HymnSummary => ({ id: 'same', bookId, number, title: '', firstLine: '' });
describe('no-space search', () => {
  it('removes only ordinary spaces and rejects short or all-digit queries', () => {
    expect(compact('qux zor-vim')).toBe('quxzor-vim'); expect(compactQuery('12 34')).toBeNull();
    expect(compactQuery('q u x')).toBeNull(); expect(compactQuery('qux zor')).toBe('quxzor');
  });
  it('filters entries by book-number pair, not shared text id', () => {
    const a = entryOf(summary('a', 1), ['Qux Zor', '!!!'], {}), b = entryOf(summary('b', 1), ['Qux Zor'], {});
    expect(matches([a, b], 'quxzor', null, [{ bookId: 'a', number: 1 }])).toEqual([b]);
  });
  it('returns UTF-16 spans across punctuation and apostrophes', () => {
    expect(snippet(['😀 Qux-zor'], 'quxzor', {})).toEqual({ line: '😀 Qux-zor', spans: [[3, 9]] });
    expect(snippet(['Qux’zor'], "qux'zor", {})).toEqual({ line: 'Qux’zor', spans: [[0, 6]] });
    expect(snippet(['qaxzor'], 'quxzor', { a: 'u' })).toEqual({ line: 'qaxzor', spans: [] });
  });
});
