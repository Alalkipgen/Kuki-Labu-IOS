import { describe, expect, it } from 'vitest';
import { barLabels, bookRows, hymnOfDay, libraryBooks, localEpochDay } from '../../src/state/library.ts';

const summary = (bookId: string, number: number, title: string) => ({ id: `${bookId}-${number}`, bookId, number, title, firstLine: '' });
const hymns = [summary('lachom', 2, 'BETA'), summary('houbungla', 3, 'alpha'), summary('houbungla', 1, 'CHIN THU'),
  summary('houbungla', 2, 'Alpha')];
const book = (id: string, title: string) => ({ id, title, edition: null, rightsStatus: 'x', hymnCount: 1 });

describe('library', () => {
  it('orders books as Android does', () => {
    expect(libraryBooks([book('zz', 'Zeta'), book('lachom', 'Lachom'), book('houbungla', 'Houbungla'), book('a', 'Anthems')])
      .map((item) => item.id)).toEqual(['houbungla', 'lachom', 'a', 'zz']);
  });

  it('lists one book by number or A–Z, titles in Title Case', () => {
    expect(bookRows(hymns, 'houbungla', false).map((row) => [row.number, row.title])).toEqual([[1, 'Chin Thu'], [2, 'Alpha'], [3, 'alpha']]);
    expect(bookRows(hymns, 'houbungla', true).map((row) => row.number)).toEqual([2, 3, 1]);
  });

  it('shortens the book names only as far as needed', () => {
    const books = [book('houbungla', 'Houbungla'), book('ladeilhen', 'Ladeilhen')];
    expect(barLabels(books, 1, () => true)).toEqual(['Houbungla', 'Ladeilhen']);
    expect(barLabels(books, 1, (names) => names.includes('HBL'))).toEqual(['HBL', 'Ladeilhen']);
    expect(barLabels(books, 1, () => false)).toEqual(['HBL', 'LDL']);
  });

  it('picks the Hymn of the Day from the local date, the same for any list order', () => {
    const noon = new Date(2026, 11, 22, 12);
    expect(localEpochDay(noon)).toBe(BigInt(Math.floor(Date.UTC(2026, 11, 22) / 86_400_000)));
    expect(hymnOfDay(hymns, noon)).toEqual(hymnOfDay([...hymns].reverse(), noon));
    expect(hymnOfDay([], noon)).toBeNull();
  });
});
