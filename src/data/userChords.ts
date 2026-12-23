// Chords: the reader's own ChordPro sheet for one hymn, in the user database (W-117).
import type { EntryKey } from '../models/hymn.ts';
import { transact } from './db.ts';

export async function readUserChords(db: IDBDatabase, key: EntryKey): Promise<string | null> {
  const row = (await transact(db, 'userChords', 'readonly', (tx) => tx.objectStore('userChords').get([key.bookId, key.number]))).result as { chordPro?: unknown } | undefined;
  return typeof row?.chordPro === 'string' ? row.chordPro : null;
}
