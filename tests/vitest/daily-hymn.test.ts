import { describe, expect, it } from 'vitest';
import { pick, stepFor } from '../../src/domain/dailyHymn';
describe('Hymn of the Day', () => {
  it('uses Android coprime step and preserves input ordering', () => {
    const entries = [{ bookId: 'b', number: 1 }, { bookId: 'a', number: 1 }];
    expect(stepFor(4n)).toBe(265n); expect(pick(-1n, entries)).toEqual(entries[0]);
    expect(entries[0].bookId).toBe('b'); expect(pick(0n, [])).toBeNull();
  });
  it('requires a positive corpus size for the helper', () => { expect(() => stepFor(0n)).toThrow(); });
});
