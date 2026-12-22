// The number keypad's rules, as Android's NumberPadSheet (docs/DESIGN.md §5).
import { display } from '../domain/titleCase.ts';
import type { HymnSummary } from '../models/hymn.ts';

export interface PadView { number: number | null; title: string | null; maxDigits: number }

export function padView(summaries: readonly HymnSummary[], bookId: string, input: string): PadView {
  const inBook = summaries.filter((item) => item.bookId === bookId);
  const number = input ? Number(input) : null;
  const match = inBook.find((item) => item.number === number);
  const largest = inBook.reduce((max, item) => Math.max(max, item.number), 0);
  return { number, title: match ? display(match.title) : null, maxDigits: Math.max(3, String(largest).length) };
}

// A leading 0 and digits past the book's largest number are ignored.
export function typeDigit(input: string, digit: number, maxDigits: number): string {
  if ((!input && digit === 0) || input.length >= maxDigits) return input;
  return input + digit;
}

// The neighbouring book for a swipe; at either end the book stays.
export function stepBook(ids: readonly string[], current: string, step: number): string {
  return ids[ids.indexOf(current) + step] ?? current;
}
