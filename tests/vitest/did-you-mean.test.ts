import { describe, expect, it } from 'vitest';
import { editDistance, suggest } from '../../src/domain/didYouMean';

describe('search suggestions', () => {
  it('compares UTF-16 units and counts transpositions as two edits', () => {
    expect(editDistance('😀', '')).toBe(2); expect(editDistance('ab', 'ba')).toBe(2);
  });
  it('retains vocabulary order on ties and ignores short or exact tokens', () => {
    expect(suggest('quxx', new Set(['quux', 'quzx']), {})).toBe('quux');
    expect(suggest('qux', new Set(['quux']), {})).toBeNull();
    expect(suggest('quux', new Set(['quux']), {})).toBeNull();
  });
});
