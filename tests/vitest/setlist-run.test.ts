import { describe, expect, it } from 'vitest';
import { state } from '../../src/domain/setlistRun';
describe('setlist run', () => {
  it('uses book and number, and the first matching duplicate', () => {
    const a = { bookId: 'alpha', number: 1 }, b = { bookId: 'beta', number: 1 };
    expect(state([a, b, a], b)).toEqual({ position: 1, total: 3, previous: a, current: b, next: a, hasPrevious: true, hasNext: true });
    expect(state([a, b, a], a).position).toBe(0);
    expect(state([a], b).current).toBeNull();
  });
});
