// At most 100 distinct entries, pruned in the same transaction as each write.
import type { EntryKey } from '../models/hymn.ts';
import type { HistoryRow } from '../models/history.ts';
import { transact } from './db.ts';
const key = (row: EntryKey): [string, number] => [row.bookId, row.number];
const sorted = (rows: HistoryRow[]) => rows.sort((a, b) => b.viewedAt - a.viewedAt);
function prune(store: IDBObjectStore): void {
  const all = store.getAll();
  all.onsuccess = () => sorted(all.result as HistoryRow[]).slice(100).forEach((row) => store.delete(key(row)));
}
export async function readHistory(db: IDBDatabase): Promise<HistoryRow[]> {
  const request = await transact(db, 'history', 'readonly', (tx) => tx.objectStore('history').getAll());
  return sorted(request.result as HistoryRow[]);
}
export async function recordHistory(db: IDBDatabase, entry: EntryKey, now: number): Promise<void> {
  await transact(db, 'history', 'readwrite', (tx) => {
    const store = tx.objectStore('history'); store.put({ ...entry, viewedAt: now }); prune(store);
  });
}
export async function clearHistory(db: IDBDatabase): Promise<HistoryRow[]> {
  const box: { rows: HistoryRow[] } = { rows: [] };
  await transact(db, 'history', 'readwrite', (tx) => {
    const store = tx.objectStore('history'), all = store.getAll();
    all.onsuccess = () => { box.rows = all.result as HistoryRow[]; store.clear(); };
  });
  return box.rows;
}
export async function restoreHistory(db: IDBDatabase, rows: HistoryRow[]): Promise<void> {
  await transact(db, 'history', 'readwrite', (tx) => {
    const store = tx.objectStore('history'), all = store.getAll();
    all.onsuccess = () => {
      const current = new Map((all.result as HistoryRow[]).map((item) => [JSON.stringify(key(item)), item.viewedAt]));
      for (const row of rows) if ((current.get(JSON.stringify(key(row))) ?? -Infinity) < row.viewedAt) store.put(row);
      prune(store);
    };
  });
}
export async function removeHistory(db: IDBDatabase, entry: EntryKey): Promise<void> {
  await transact(db, 'history', 'readwrite', (tx) => tx.objectStore('history').delete(key(entry)));
}
