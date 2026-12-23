// All multi-store changes are atomic; collection membership implies a favourite.
import { boundedName } from '../domain/setlistShare.ts';
import { sameIgnoreCase } from '../domain/recentSearches.ts';
import type { EntryKey } from '../models/hymn.ts';
import type { Favourite, Collection, CollectionItem, SavedRows, SavedUndo } from '../models/saved.ts';
import { transact } from './db.ts';
const keyOf = (key: EntryKey): [string, number] => [key.bookId, key.number];
const itemKey = (item: CollectionItem): [number, string, number] => [item.collectionId, item.bookId, item.number];
const sameKey = (a: EntryKey, b: EntryKey): boolean => a.bookId === b.bookId && a.number === b.number;

export async function readSaved(db: IDBDatabase): Promise<SavedRows> {
  const result = await transact(db, ['favourites', 'collections', 'collectionItems'], 'readonly', (tx) => ({
    favourites: tx.objectStore('favourites').getAll(), collections: tx.objectStore('collections').getAll(), items: tx.objectStore('collectionItems').getAll(),
  }));
  return { favourites: result.favourites.result as Favourite[], collections: result.collections.result as Collection[], items: result.items.result as CollectionItem[] };
}
export async function addFavourite(db: IDBDatabase, key: EntryKey, now: number): Promise<void> {
  await transact(db, 'favourites', 'readwrite', (tx) => {
    const store = tx.objectStore('favourites'), get = store.get(keyOf(key));
    get.onsuccess = () => { if (!get.result) store.put({ ...key, addedAt: now }); };
  });
}
export async function removeFavourite(db: IDBDatabase, key: EntryKey): Promise<SavedUndo | null> {
  const box: { value: SavedUndo | null } = { value: null };
  await transact(db, ['favourites', 'collectionItems'], 'readwrite', (tx) => {
    const fav = tx.objectStore('favourites'), items = tx.objectStore('collectionItems');
    const get = fav.get(keyOf(key)), all = items.getAll();
    all.onsuccess = () => {
      if (!get.result) return;
      const removed = (all.result as CollectionItem[]).filter((row) => sameKey(row, key));
      box.value = { kind: 'favourite', favourite: get.result as Favourite, items: removed };
      fav.delete(keyOf(key)); removed.forEach((row) => items.delete(itemKey(row)));
    };
  });
  return box.value;
}
export async function createCollection(db: IDBDatabase, name: string, now: number, syncId: string): Promise<number | null> {
  const bounded = boundedName(name); if (!bounded) return null;
  const box: { id: number | null } = { id: null };
  await transact(db, 'collections', 'readwrite', (tx) => {
    const store = tx.objectStore('collections'), all = store.getAll();
    all.onsuccess = () => {
      const existing = (all.result as Collection[]).find((row) => sameIgnoreCase(row.name, bounded));
      if (existing) { box.id = existing.id; return; }
      const add = store.add({ name: bounded, createdAt: now, syncId });
      add.onsuccess = () => { box.id = Number(add.result); };
    };
  });
  return box.id;
}
export async function renameCollection(db: IDBDatabase, id: number, name: string): Promise<boolean> {
  const bounded = boundedName(name); if (!bounded) return false;
  const box = { ok: false };
  await transact(db, 'collections', 'readwrite', (tx) => {
    const store = tx.objectStore('collections'), all = store.getAll();
    all.onsuccess = () => {
      const rows = all.result as Collection[], row = rows.find((item) => item.id === id);
      if (!row || rows.some((item) => item.id !== id && sameIgnoreCase(item.name, bounded))) return;
      store.put({ ...row, name: bounded }); box.ok = true;
    };
  });
  return box.ok;
}
export async function deleteCollection(db: IDBDatabase, id: number): Promise<SavedUndo | null> {
  const box: { value: SavedUndo | null } = { value: null };
  await transact(db, ['collections', 'collectionItems'], 'readwrite', (tx) => {
    const collections = tx.objectStore('collections'), items = tx.objectStore('collectionItems');
    const get = collections.get(id), all = items.getAll();
    all.onsuccess = () => {
      if (!get.result) return;
      const removed = (all.result as CollectionItem[]).filter((row) => row.collectionId === id);
      box.value = { kind: 'collection', collection: get.result as Collection, items: removed };
      collections.delete(id); removed.forEach((row) => items.delete(itemKey(row)));
    };
  });
  return box.value;
}
export async function addToCollection(db: IDBDatabase, id: number, key: EntryKey, now: number): Promise<void> {
  await transact(db, ['collections', 'favourites', 'collectionItems'], 'readwrite', (tx) => {
    const collections = tx.objectStore('collections'), fav = tx.objectStore('favourites'), items = tx.objectStore('collectionItems');
    const collection = collections.get(id), existing = fav.get(keyOf(key));
    existing.onsuccess = () => {
      if (!collection.result) return;
      if (!existing.result) fav.put({ ...key, addedAt: now });
      items.put({ collectionId: id, ...key });
    };
  });
}
export async function removeFromCollection(db: IDBDatabase, id: number, key: EntryKey): Promise<SavedUndo | null> {
  const box: { value: SavedUndo | null } = { value: null }, item = { collectionId: id, ...key };
  await transact(db, 'collectionItems', 'readwrite', (tx) => {
    const store = tx.objectStore('collectionItems'), get = store.get(itemKey(item));
    get.onsuccess = () => { if (get.result) { box.value = { kind: 'item', item }; store.delete(itemKey(item)); } };
  });
  return box.value;
}
export async function undoSaved(db: IDBDatabase, undo: SavedUndo, now: number): Promise<void> {
  await transact(db, ['favourites', 'collections', 'collectionItems'], 'readwrite', (tx) => {
    const fav = tx.objectStore('favourites'), collections = tx.objectStore('collections'), items = tx.objectStore('collectionItems');
    const all = collections.getAll();
    all.onsuccess = () => {
      const rows = all.result as Collection[];
      if (undo.kind === 'favourite') {
        const get = fav.get(keyOf(undo.favourite));
        get.onsuccess = () => { if (!get.result) fav.put(undo.favourite); };
        undo.items.filter((item) => rows.some((row) => row.id === item.collectionId)).forEach((item) => items.put(item));
      } else if (undo.kind === 'item') {
        if (!rows.some((row) => row.id === undo.item.collectionId)) return;
        const get = fav.get(keyOf(undo.item));
        get.onsuccess = () => { if (!get.result) fav.put({ bookId: undo.item.bookId, number: undo.item.number, addedAt: now }); };
        items.put(undo.item);
      } else {
        const existing = rows.find((row) => row.syncId === undo.collection.syncId);
        const putItems = (id: number) => undo.items.forEach((item) => {
          const get = fav.get(keyOf(item));
          get.onsuccess = () => { if (!get.result) fav.put({ bookId: item.bookId, number: item.number, addedAt: now }); };
          items.put({ ...item, collectionId: id });
        });
        if (existing) putItems(existing.id);
        else {
          const { id: _id, ...value } = undo.collection;
          const add = collections.add(value);
          add.onsuccess = () => putItems(Number(add.result));
        }
      }
    };
  });
}
