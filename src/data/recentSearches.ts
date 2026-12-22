// Recent searches use Android's newline-delimited setting in the separate user database.
import { transact } from './db.ts';
const key = 'recent_searches';
export async function readRecentSearches(db: IDBDatabase): Promise<string[]> {
  const stored = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get(key))).result;
  return typeof stored === 'string' ? stored.split('\n').filter((value) => value.trim()).slice(0, 10) : [];
}
export async function writeRecentSearches(db: IDBDatabase, queries: readonly string[]): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(queries.join('\n'), key));
}
