// Entry rows: look up by explicit book-number map key, preserving requested order (W-4).
import type { EntryKey, EntryRow, HymnSummary } from '../models/hymn.ts';
export interface SummaryEntry { key: EntryKey; summary: HymnSummary }
export function resolve(keys: readonly EntryKey[], summaries: readonly SummaryEntry[]): EntryRow[] {
  const byBook = new Map<string, Map<number, HymnSummary>>();
  for (const { key, summary } of summaries) {
    let byNumber = byBook.get(key.bookId);
    if (!byNumber) { byNumber = new Map(); byBook.set(key.bookId, byNumber); }
    byNumber.set(key.number, summary);
  }
  return keys.map((key) => ({ key, summary: byBook.get(key.bookId)?.get(key.number) ?? null }));
}
