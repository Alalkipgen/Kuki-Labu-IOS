// Collect one consistent user-data snapshot for Android's backup encoder.
import { APP, encode, formatFor } from '../domain/backup.ts';
import type { BackupContents, BackupSetting, RestoreCounts } from '../models/backup.ts';
import type { EntryKey } from '../models/hymn.ts';
import { BOOLEAN_KEYS, INTEGER_KEYS, STRING_KEYS } from '../models/settings.ts';
import type { Collection, CollectionItem, Favourite } from '../models/saved.ts';
import type { HistoryRow } from '../models/history.ts';
import type { Setlist, SetlistItem } from '../models/setlists.ts';
import { transact } from './db.ts';
type Chord = EntryKey & { chordPro: string; updatedAt: number };
const long = (value: number): bigint => { if (!Number.isSafeInteger(value)) throw new RangeError('Unsafe stored timestamp'); return BigInt(value); };
const entry = (value: EntryKey) => ({ book: value.bookId, number: value.number });
export async function exportBackup(db: IDBDatabase, now: number): Promise<string> {
  const names = [...BOOLEAN_KEYS, ...INTEGER_KEYS, ...STRING_KEYS];
  const read = await transact(db, ['favourites', 'history', 'setlists', 'setlistItems', 'collections', 'collectionItems', 'userChords', 'settings'], 'readonly', (tx) => ({
    favourites: tx.objectStore('favourites').getAll(), history: tx.objectStore('history').getAll(),
    setlists: tx.objectStore('setlists').getAll(), setlistItems: tx.objectStore('setlistItems').getAll(),
    collections: tx.objectStore('collections').getAll(), collectionItems: tx.objectStore('collectionItems').getAll(),
    chords: tx.objectStore('userChords').getAll(), settings: names.map((key) => tx.objectStore('settings').get(key)),
  }));
  const settings = new Map<string, BackupSetting>();
  names.forEach((name, i) => {
    const value = read.settings[i].result;
    if (typeof value === 'string') settings.set(name, { kind: 'string', value });
    else if (typeof value === 'boolean') settings.set(name, { kind: 'boolean', value });
    else if (typeof value === 'number' && Number.isSafeInteger(value)) settings.set(name, { kind: 'number', raw: String(value) });
  });
  const setlistItems = read.setlistItems.result as SetlistItem[], collectionItems = read.collectionItems.result as CollectionItem[];
  const collections = (read.collections.result as Collection[]).map((list) => ({ name: list.name, createdAt: long(list.createdAt), entries: collectionItems.filter((item) => item.collectionId === list.id).map(entry) }));
  const contents: BackupContents = {
    app: APP, format: formatFor(collections), createdAt: long(now),
    favourites: (read.favourites.result as Favourite[]).map((item) => ({ ...entry(item), addedAt: long(item.addedAt) })),
    history: (read.history.result as HistoryRow[]).map((item) => ({ ...entry(item), viewedAt: long(item.viewedAt) })),
    setlists: (read.setlists.result as Setlist[]).map((list) => ({ name: list.name, createdAt: long(list.createdAt), entries: setlistItems.filter((item) => item.setlistId === list.id).sort((a, b) => a.position - b.position).map(entry) })),
    chords: (read.chords.result as Chord[]).map((item) => ({ ...entry(item), chordPro: item.chordPro, updatedAt: long(item.updatedAt) })),
    settings, collections,
  };
  return encode(contents);
}

// Restore everything in one transaction. Data already on the device is never removed;
// Android's setting restore rules intentionally replace/reset the backed-up settings.
import { restore as restoreSettings } from '../domain/settingsRestore.ts';
import { sameIgnoreCase } from '../domain/recentSearches.ts';
import type { StoredSettings } from '../models/settings.ts';

const key = (book: string, number: number) => JSON.stringify([book, number]);
const safeTimestamp = (value: bigint): number => {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || BigInt(number) !== value) throw new RangeError('Backup timestamp cannot be stored losslessly');
  return number;
};
const listKey = (name: string, entries: { book: string; number: number }[]) => JSON.stringify([name, entries.map((e) => [e.book, e.number])]);

export async function restoreBackup(db: IDBDatabase, contents: BackupContents, now: number, makeId: () => string): Promise<RestoreCounts> {
  if (!Number.isSafeInteger(now)) throw new RangeError('Unsafe clock');
  // Validate every timestamp before opening a write transaction; never truncate a Long.
  for (const item of contents.favourites) safeTimestamp(item.addedAt);
  for (const item of contents.history) safeTimestamp(item.viewedAt);
  for (const item of contents.setlists) safeTimestamp(item.createdAt);
  for (const item of contents.collections) safeTimestamp(item.createdAt);
  for (const item of contents.chords) safeTimestamp(item.updatedAt);
  const counts: RestoreCounts = { favourites: 0, history: 0, setlists: 0, chords: 0, collections: 0, settings: 0 };
  const stores = ['favourites', 'history', 'setlists', 'setlistItems', 'collections', 'collectionItems', 'userChords', 'settings'];
  await transact(db, stores, 'readwrite', (tx) => {
    const fav = tx.objectStore('favourites'), history = tx.objectStore('history'), lists = tx.objectStore('setlists');
    const listItems = tx.objectStore('setlistItems'), collections = tx.objectStore('collections'), collectionItems = tx.objectStore('collectionItems');
    const chords = tx.objectStore('userChords'), settings = tx.objectStore('settings');
    const f = fav.getAll(), h = history.getAll(), l = lists.getAll(), li = listItems.getAll();
    const c = collections.getAll(), ci = collectionItems.getAll(), ch = chords.getAll();
    const settingNames = [...BOOLEAN_KEYS, ...INTEGER_KEYS, ...STRING_KEYS];
    const values = settingNames.map((name) => settings.get(name));
    const last = settings.getAllKeys();
    last.onsuccess = () => {
      const favs = new Set((f.result as Favourite[]).map((row) => key(row.bookId, row.number)));
      for (const row of contents.favourites) {
        const k = key(row.book, row.number); if (favs.has(k)) continue;
        fav.put({ bookId: row.book, number: row.number, addedAt: safeTimestamp(row.addedAt) }); favs.add(k); counts.favourites++;
      }
      const historyRows = h.result as HistoryRow[], viewed = new Set(historyRows.map((row) => key(row.bookId, row.number)));
      for (const row of contents.history) {
        const k = key(row.book, row.number); if (viewed.has(k)) continue;
        const value = { bookId: row.book, number: row.number, viewedAt: safeTimestamp(row.viewedAt) };
        history.put(value); historyRows.push(value); viewed.add(k); counts.history++;
      }
      historyRows.sort((a, b) => b.viewedAt - a.viewedAt).slice(100).forEach((row) => history.delete([row.bookId, row.number]));
      const allListItems = li.result as SetlistItem[];
      const haveLists = new Set((l.result as Setlist[]).map((row) => listKey(row.name, allListItems.filter((item) => item.setlistId === row.id).sort((a, b) => a.position - b.position).map((item) => ({ book: item.bookId, number: item.number })))));
      for (const row of contents.setlists) {
        const signature = listKey(row.name, row.entries); if (haveLists.has(signature)) continue;
        haveLists.add(signature); counts.setlists++;
        const add = lists.add({ name: row.name, createdAt: safeTimestamp(row.createdAt), syncId: makeId() });
        add.onsuccess = () => row.entries.forEach((item, position) => listItems.add({ setlistId: Number(add.result), bookId: item.book, number: item.number, position }));
      }
      const chordTimes = new Map((ch.result as Chord[]).map((row) => [key(row.bookId, row.number), row.updatedAt]));
      for (const row of contents.chords) {
        const k = key(row.book, row.number), timestamp = safeTimestamp(row.updatedAt), old = chordTimes.get(k);
        if (old !== undefined && old >= timestamp) continue;
        chords.put({ bookId: row.book, number: row.number, chordPro: row.chordPro, updatedAt: timestamp }); counts.chords++;
      }
      type Group = { name: string; id: number | null; members: Set<string>; pending: { bookId: string; number: number }[] };
      const items = ci.result as CollectionItem[];
      const groups: Group[] = (c.result as Collection[]).map((row) => ({ name: row.name, id: row.id,
        members: new Set(items.filter((item) => item.collectionId === row.id).map((item) => key(item.bookId, item.number))), pending: [] }));
      for (const row of contents.collections) {
        let group = groups.find((item) => sameIgnoreCase(item.name, row.name));
        const created = !group;
        if (!group) {
          group = { name: row.name, id: null, members: new Set(), pending: [] }; groups.push(group);
          const current = group, add = collections.add({ name: row.name, createdAt: safeTimestamp(row.createdAt), syncId: makeId() });
          add.onsuccess = () => current.pending.forEach((item) => collectionItems.put({ collectionId: Number(add.result), ...item }));
        }
        let added = false;
        for (const item of row.entries) {
          const k = key(item.book, item.number); if (group.members.has(k)) continue;
          group.members.add(k); added = true;
          const entry = { bookId: item.book, number: item.number };
          if (group.id === null) group.pending.push(entry); else collectionItems.put({ collectionId: group.id, ...entry });
          if (!favs.has(k)) { fav.put({ ...entry, addedAt: now }); favs.add(k); counts.favourites++; }
        }
        if (created || added) counts.collections++;
      }
      // Android also repairs any pre-existing collection membership lacking a favourite.
      for (const item of items) {
        const k = key(item.bookId, item.number);
        if (!favs.has(k)) { fav.put({ bookId: item.bookId, number: item.number, addedAt: now }); favs.add(k); counts.favourites++; }
      }
      const current: Record<string, boolean | number | string> = {};
      settingNames.forEach((name, i) => { const value = values[i].result; if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') current[name] = value; });
      const restored = restoreSettings(current as StoredSettings, contents.settings); counts.settings = restored.count;
      if (restored.count) for (const name of settingNames) {
        const value = restored.settings[name]; if (value === undefined) settings.delete(name); else settings.put(value, name);
      }
    };
  });
  return counts;
}
