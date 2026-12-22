import { describe, expect, it } from 'vitest';
import { groupOf, of, visible } from '../../src/domain/searchGroups';
describe('search groups', () => {
  it('orders groups and retains hit order', () => {
    expect(groupOf(-1)).toBe('NUMBER'); expect(groupOf(7)).toBe('LYRICS');
    expect(of([{ tier: 3 }, { tier: 0 }, { tier: 1 }, { tier: 2 }]).map(([g, hits]) => [g, hits.length])).toEqual([['NUMBER', 1], ['TITLES', 1], ['LYRICS', 2]]);
  });
  it('caps only collapsed groups', () => {
    const rows = Array.from({ length: 27 }, (_, n) => n);
    expect(visible(rows, false)).toHaveLength(25); expect(visible(rows, true)).toHaveLength(27);
  });
});
