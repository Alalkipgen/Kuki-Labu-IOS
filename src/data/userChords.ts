// Chords: the reader's own ChordPro sheet for one hymn, in the user database (W-117).
import type { EntryKey } from '../models/hymn.ts';
import { transact } from './db.ts';

export async function readUserChords(db: IDBDatabase, key: EntryKey): Promise<string | null> {
  const row = (await transact(db, 'userChords', 'readonly', (tx) => tx.objectStore('userChords').get([key.bookId, key.number]))).result as { chordPro?: unknown } | undefined;
  return typeof row?.chordPro === 'string' ? row.chordPro : null;
}

export async function saveUserChords(db: IDBDatabase, key: EntryKey, chordPro: string | null, now: number): Promise<void> {
  await transact(db, 'userChords', 'readwrite', (tx) => {
    const store = tx.objectStore('userChords');
    if (chordPro === null) store.delete([key.bookId, key.number]);
    else store.put({ bookId: key.bookId, number: key.number, chordPro, updatedAt: now });
  });
}
