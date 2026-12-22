// Hymn of the Day: deterministic rotation in Android book-and-number order.
import type { EntryKey } from '../models/hymn';

export const BASE_STEP = 264n;

// Hymn of the Day: choose the first coprime step for a positive size.
export function stepFor(size: bigint): bigint {
  if (size <= 0n) throw new RangeError('Corpus size must be positive');
  let step = BASE_STEP;
  while (true) {
    let a = step, b = size;
    while (b !== 0n) [a, b] = [b, a % b];
    if (a === 1n) return step;
    step += 1n;
  }
}

// Hymn of the Day: sort without mutation and preserve epoch-day precision.
export function pick(epochDay: bigint, entries: readonly EntryKey[]): EntryKey | null {
  if (entries.length === 0) return null;
  const ordered = [...entries].sort((a, b) => a.bookId < b.bookId ? -1 : a.bookId > b.bookId ? 1 : a.number - b.number);
  const size = BigInt(ordered.length);
  const day = ((epochDay % size) + size) % size;
  return ordered[Number((day * stepFor(size)) % size)];
}
