import { describe, expect, it } from 'vitest';
import { resolve } from '../../src/domain/entryRows';
describe('entry rows', () => {
  it('retains missing rows and distinguishes book-number identity', () => {
    const a = { bookId: 'a', number: 1 }, b = { bookId: 'b', number: 1 };
    const summary = { ...b, id: 'synthetic', title: 'Sample', firstLine: '' };
    expect(resolve([a, b, a], [{ key: b, summary }])).toEqual([{ key: a, summary: null }, { key: b, summary }, { key: a, summary: null }]);
  });
  it('looks up the supplied map key, not fields inside its value', () => {
    const key = { bookId: 'alpha', number: 1 };
    const summary = { bookId: 'beta', number: 1, id: 'synthetic', title: 'Sample', firstLine: '' };
    expect(resolve([key], [{ key, summary }])).toEqual([{ key, summary }]);
  });
});
