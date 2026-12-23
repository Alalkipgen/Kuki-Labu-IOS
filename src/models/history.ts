import type { EntryKey } from './hymn.ts';
export interface HistoryRow extends EntryKey { viewedAt: number }
export interface HistoryAdapter {
  read(): Promise<HistoryRow[]>;
  record(key: EntryKey): Promise<void>;
  clear(): Promise<HistoryRow[]>;
  restore(rows: HistoryRow[]): Promise<void>;
  remove(key: EntryKey): Promise<void>;
}
