import { describe, expect, it } from 'vitest';
import { padView, stepBook, typeDigit } from '../../src/state/numberPad.ts';

const summary = (bookId: string, number: number, title: string) => ({ id: `${bookId}-${number}`, bookId, number, title, firstLine: '' });
const hymns = [summary('a', 7, 'SEVEN'), summary('a', 1200, 'Big'), summary('b', 7, 'Other')];

describe('number pad', () => {
  it('previews the hymn in the chosen book and says when there is none', () => {
    expect(padView(hymns, 'a', '')).toEqual({ number: null, title: null, maxDigits: 4 });
    expect(padView(hymns, 'a', '7')).toMatchObject({ number: 7, title: 'Seven' });
    expect(padView(hymns, 'b', '7')).toMatchObject({ title: 'Other', maxDigits: 3 });
    expect(padView(hymns, 'b', '8')).toMatchObject({ number: 8, title: null });
  });

  it('ignores a leading zero and extra digits', () => {
    expect(typeDigit('', 0, 3)).toBe('');
    expect(typeDigit('1', 0, 3)).toBe('10');
    expect(typeDigit('123', 4, 3)).toBe('123');
  });

  it('steps between books and stops at either end', () => {
    expect(stepBook(['a', 'b'], 'a', 1)).toBe('b');
    expect(stepBook(['a', 'b'], 'a', -1)).toBe('a');
    expect(stepBook(['a', 'b'], 'b', 1)).toBe('b');
  });
});
