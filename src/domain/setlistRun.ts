// Setlist run: neighbours use the composite book-number identity (W-4).
import type { EntryKey } from '../models/hymn.ts';
export interface RunState {
  position: number; total: number; previous: EntryKey | null; current: EntryKey | null; next: EntryKey | null;
  hasPrevious: boolean; hasNext: boolean;
}
export function state(entries: readonly EntryKey[], current: EntryKey): RunState {
  const position = entries.findIndex((entry) => entry.bookId === current.bookId && entry.number === current.number);
  const previous = position < 0 ? null : entries[position - 1] ?? null;
  const next = position < 0 ? null : entries[position + 1] ?? null;
  return { position, total: entries.length, previous, current: position < 0 ? null : current, next,
    hasPrevious: previous !== null, hasNext: next !== null };
}
