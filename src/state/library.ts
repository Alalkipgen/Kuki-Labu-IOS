// What the library shows (docs/DESIGN.md §5): Android's book order, list sorts, book bar labels and
// Hymn of the Day.
import { choose } from '../domain/barLabels.ts';
import { sorted } from '../domain/bookOrder.ts';
import { of as shortName } from '../domain/bookShortName.ts';
import { pick } from '../domain/dailyHymn.ts';
import { display } from '../domain/titleCase.ts';
import type { BookInfo, HymnSummary } from '../models/hymn.ts';

export interface HymnRow { bookId: string; number: number; title: string }

export const libraryBooks = (books: readonly BookInfo[]): BookInfo[] => sorted(books);

export const toRow = ({ bookId, number, title }: HymnSummary): HymnRow => ({ bookId, number, title: display(title) });

// By number, or A–Z by lowercased title; equal titles keep number order, as Android's stable sort.
export function bookRows(summaries: readonly HymnSummary[], bookId: string, alpha: boolean): HymnRow[] {
  const byNumber = summaries.filter((item) => item.bookId === bookId).sort((a, b) => a.number - b.number);
  if (alpha) {
    const key = new Map(byNumber.map((item) => [item, item.title.toLowerCase()]));
    byNumber.sort((a, b) => (key.get(a)! < key.get(b)! ? -1 : key.get(a)! > key.get(b)! ? 1 : 0));
  }
  return byNumber.map(toRow);
}

// Full titles, else the chosen one full and the others short, else all short.
export function barLabels(books: readonly Pick<BookInfo, 'id' | 'title'>[], selected: number, fits: (names: readonly string[]) => boolean): readonly string[] {
  return choose(books.map((book) => book.title), books.map((book) => shortName(book.id, book.title)), selected, fits);
}

// Days since 1970 in the phone's own time zone, as Android counts them.
export const localEpochDay = (now: Date): bigint => BigInt(Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000));

export function hymnOfDay(summaries: readonly HymnSummary[], now: Date): HymnRow | null {
  const key = pick(localEpochDay(now), summaries);
  const found = key && summaries.find((item) => item.bookId === key.bookId && item.number === key.number);
  return found ? toRow(found) : null;
}

// Adjacent entries use number order within the same book, skipping missing numbers.
export function neighbours(summaries: readonly HymnSummary[], bookId: string, number: number): [number | null, number | null] {
  const numbers = summaries.filter((item) => item.bookId === bookId).map((item) => item.number).sort((a, b) => a - b);
  const index = numbers.indexOf(number);
  return index < 0 ? [null, null] : [numbers[index - 1] ?? null, numbers[index + 1] ?? null];
}
