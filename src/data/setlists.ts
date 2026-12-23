// Android's composite entry identity and ordering, with atomic multi-store edits.
import { moved, nextPosition, resequenced } from '../domain/setlistOrder.ts';
import { boundedName } from '../domain/setlistShare.ts';
import type { EntryKey } from '../models/hymn.ts';
import type { Setlist, SetlistItem, SetlistRows } from '../models/setlists.ts';
import { transact } from './db.ts';
const itemKey = (id: number, key: EntryKey): [number, string, number] => [id, key.bookId, key.number];
const ordered = (items: SetlistItem[]) => items.sort((a, b) => a.position - b.position);
export async function readSetlists(db: IDBDatabase): Promise<SetlistRows> {
  const requests = await transact(db, ['setlists', 'setlistItems'], 'readonly', (tx) => ({
    lists: tx.objectStore('setlists').getAll(), items: tx.objectStore('setlistItems').getAll(),
  }));
  return { lists: requests.lists.result as Setlist[], items: ordered(requests.items.result as SetlistItem[]) };
}
export async function createSetlist(db: IDBDatabase, name: string, now: number, syncId: string): Promise<number | null> {
  const value = boundedName(name); if (!value) return null;
  const result = await transact(db, 'setlists', 'readwrite', (tx) => tx.objectStore('setlists').add({ name: value, createdAt: now, syncId }));
  return Number(result.result);
}
export async function renameSetlist(db: IDBDatabase, id: number, name: string): Promise<void> {
  const value = boundedName(name); if (!value) return;
  await transact(db, 'setlists', 'readwrite', (tx) => {
    const store = tx.objectStore('setlists'), get = store.get(id);
    get.onsuccess = () => { if (get.result) store.put({ ...get.result, name: value }); };
  });
}
export async function deleteSetlist(db: IDBDatabase, id: number): Promise<void> {
  await transact(db, ['setlists', 'setlistItems'], 'readwrite', (tx) => {
    tx.objectStore('setlists').delete(id);
    const items = tx.objectStore('setlistItems'), all = items.index('bySetlist').getAll(id);
    all.onsuccess = () => (all.result as SetlistItem[]).forEach((item) => items.delete(itemKey(id, item)));
  });
}
export async function addSetlistEntry(db: IDBDatabase, id: number, key: EntryKey): Promise<void> {
  await transact(db, ['setlists', 'setlistItems'], 'readwrite', (tx) => {
    const list = tx.objectStore('setlists').get(id), items = tx.objectStore('setlistItems');
    const all = items.index('bySetlist').getAll(id);
    all.onsuccess = () => {
      const rows = all.result as SetlistItem[];
      if (!list.result || rows.some((row) => row.bookId === key.bookId && row.number === key.number)) return;
      items.add({ setlistId: id, bookId: key.bookId, number: key.number, position: nextPosition(rows.map((row) => row.position)) });
    };
  });
}
export async function removeSetlistEntry(db: IDBDatabase, id: number, key: EntryKey): Promise<void> {
  await transact(db, 'setlistItems', 'readwrite', (tx) => tx.objectStore('setlistItems').delete(itemKey(id, key)));
}
export async function moveSetlistEntry(db: IDBDatabase, id: number, from: number, to: number): Promise<void> {
  await transact(db, 'setlistItems', 'readwrite', (tx) => {
    const store = tx.objectStore('setlistItems'), all = store.index('bySetlist').getAll(id);
    all.onsuccess = () => {
      const rows = ordered(all.result as SetlistItem[]), result = moved(rows, from, to);
      if (result === rows) return;
      const positions = resequenced(result.length);
      result.forEach((item, i) => store.put({ ...item, position: positions[i] }));
    };
  });
}
export async function importSetlist(db: IDBDatabase, name: string, keys: EntryKey[], now: number, syncId: string): Promise<number> {
  const box = { id: 0 };
  await transact(db, ['setlists', 'setlistItems'], 'readwrite', (tx) => {
    const add = tx.objectStore('setlists').add({ name, createdAt: now, syncId }), items = tx.objectStore('setlistItems');
    add.onsuccess = () => {
      box.id = Number(add.result);
      keys.forEach((key, position) => items.add({ setlistId: box.id, bookId: key.bookId, number: key.number, position }));
    };
  });
  return box.id;
}
