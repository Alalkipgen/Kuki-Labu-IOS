import { describe, expect, it } from 'vitest';
import { neighbours } from '../../src/state/library.ts';
import type { HymnSummary } from '../../src/models/hymn.ts';

const summary = (bookId: string, number: number): HymnSummary => ({ bookId, number, id: '', title: '', firstLine: '' });
describe('reader neighbours', () => {
  it('uses existing numbers within the book, independent of input order', () => {
    const items = [summary('a', 8), summary('b', 3), summary('a', 1), summary('a', 4)];
    expect(neighbours(items, 'a', 4)).toEqual([1, 8]);
    expect(neighbours(items, 'a', 1)).toEqual([null, 4]);
    expect(neighbours(items, 'a', 8)).toEqual([4, null]);
    expect(neighbours(items, 'a', 2)).toEqual([null, null]);
  });
});
