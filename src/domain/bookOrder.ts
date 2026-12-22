// Book order: Android ranks known book prefixes before sorting by lowercased title.
import type { BookInfo } from '../models/hymn';
const leading = ['houbung', 'ladeilhen', 'lachom'];
export function rank(book: BookInfo): number {
  const id = book.id.toLowerCase(), title = book.title.toLowerCase();
  const index = leading.findIndex((prefix) => id.startsWith(prefix) || title.startsWith(prefix));
  return index < 0 ? leading.length : index;
}
export function sorted(books: readonly BookInfo[]): BookInfo[] {
  return [...books].sort((a, b) => {
    const difference = rank(a) - rank(b);
    if (difference) return difference;
    const left = a.title.toLowerCase(), right = b.title.toLowerCase();
    return left < right ? -1 : left > right ? 1 : 0;
  });
}
