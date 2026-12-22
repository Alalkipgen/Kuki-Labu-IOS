// Setlist ordering: keep Android's ordering and book-number identity semantics.
import type { EntryKey } from '../models/hymn';

const key = ({ bookId, number }: EntryKey): string => JSON.stringify([bookId, number]);

export function nextPosition(positions: readonly number[]): number {
  const maximum = positions.length ? positions.reduce((max, value) => Math.max(max, value), -2147483648) : -1;
  return (maximum + 1) | 0;
}
export function resequenced(count: number): number[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => index);
}
export function moved(entries: readonly EntryKey[], from: number, to: number): readonly EntryKey[] {
  if (from < 0 || from >= entries.length || to < 0 || to >= entries.length || from === to) return entries;
  const out = [...entries];
  out.splice(to, 0, out.splice(from, 1)[0]);
  return out;
}
export function reordered(current: readonly EntryKey[], wanted: readonly EntryKey[]): EntryKey[] {
  const present = new Set(current.map(key));
  const placed = new Set<string>();
  const head = wanted.filter((entry) => {
    const id = key(entry);
    if (!present.has(id) || placed.has(id)) return false;
    placed.add(id); return true;
  });
  return [...head, ...current.filter((entry) => !placed.has(key(entry)))];
}
export function restored(current: readonly EntryKey[], item: EntryKey, index: number): readonly EntryKey[] {
  if (current.some((entry) => key(entry) === key(item))) return current;
  const out = [...current];
  out.splice(Math.max(0, Math.min(out.length, index)), 0, item);
  return out;
}
