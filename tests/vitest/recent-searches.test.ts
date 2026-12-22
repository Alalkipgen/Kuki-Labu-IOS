import { describe, expect, it } from 'vitest';
import { record, remove, restore } from '../../src/domain/recentSearches';

describe('recent searches', () => {
  it('normalizes only Android regex whitespace and limits results', () => {
    expect(record(['other'], '  qux\t  zor  ')).toEqual(['qux zor', 'other']);
    expect(record([], 'qux\u00a0zor')).toEqual(['qux\u00a0zor']);
    expect(record(Array.from({ length: 12 }, (_, i) => String(i)), 'new')).toHaveLength(10);
  });
  it('matches Android case-insensitively without deduplicating previous items', () => {
    expect(record(['I'], 'ı')).toEqual(['ı']);
    expect(remove(['İ', 'i', 'x'], 'I')).toEqual(['x']);
    expect(remove(['𐐀'], '𐐨')).toEqual([]);
    expect(restore([], ['qux', 'QUX'])).toEqual(['qux', 'QUX']);
  });
});
