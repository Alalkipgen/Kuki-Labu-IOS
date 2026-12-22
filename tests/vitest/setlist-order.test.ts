import { describe, expect, it } from 'vitest';
import { moved, nextPosition, reordered, restored } from '../../src/domain/setlistOrder';
describe('setlist ordering', () => {
  it('moves and restores composite keys without conflating books', () => {
    const a = { bookId: 'a', number: 1 }, b = { bookId: 'b', number: 1 };
    expect(moved([a, b], 0, 1)).toEqual([b, a]); expect(restored([a], b, 0)).toEqual([b, a]);
    expect(reordered([a, b], [b])).toEqual([b, a]);
  });
  it('uses Android integer overflow for next position', () => { expect(nextPosition([2147483647])).toBe(-2147483648); });
});
