import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { encode, parse } from '../../src/domain/backup.ts';
import { exportBackup, restoreBackup } from '../../src/data/backupIO.ts';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { BOOLEAN_KEYS, INTEGER_KEYS, STRING_KEYS } from '../../src/models/settings.ts';
import type { BackupContents, BackupSetting } from '../../src/models/backup.ts';

const settings = new Map<string, BackupSetting>([
  ...BOOLEAN_KEYS.map((name) => [name, { kind: 'boolean' as const, value: true }] as const),
  ...INTEGER_KEYS.map((name) => [name, { kind: 'number' as const, raw: '1' }] as const),
  ...STRING_KEYS.map((name) => [name, { kind: 'string' as const, value: name === 'saved_custom_themes' ? '[]' : name === 'per_song_auto_scroll' ? 'synthetic:1=120' : name === 'recent_searches' ? 'synthetic' : 'synthetic-value' }] as const),
]);
const contents: BackupContents = {
  app: 'kuki-labu', format: 2, createdAt: 100n,
  favourites: [{ book: 'synthetic', number: 1, addedAt: 10n }, { book: 'synthetic', number: 2, addedAt: 11n }],
  history: [{ book: 'synthetic', number: 2, viewedAt: 12n }],
  setlists: [{ name: 'Synthetic list', createdAt: 13n, entries: [{ book: 'synthetic', number: 2 }, { book: 'synthetic', number: 1 }] }],
  chords: [{ book: 'synthetic', number: 1, chordPro: '[C]zor', updatedAt: 14n }], settings,
  collections: [{ name: 'Synthetic group', createdAt: 15n, entries: [{ book: 'synthetic', number: 1 }] }],
};
const db = () => openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
let id = 0; const makeId = () => `synthetic-id-${++id}`;

it('restores and exports every backup section and every backed-up setting', async () => {
  const database = await db();
  const decoded = parse(encode(contents)); expect(decoded.kind).toBe('ok'); if (decoded.kind !== 'ok') throw new Error('invalid fixture');
  expect(await restoreBackup(database, decoded.contents, 100, makeId)).toEqual({ favourites: 2, history: 1, setlists: 1, chords: 1, collections: 1, settings: 23 });
  const output = parse(await exportBackup(database, 100));
  expect(output.kind).toBe('ok'); if (output.kind !== 'ok') throw new Error('invalid export');
  expect(output.contents).toEqual(decoded.contents);
  expect(await restoreBackup(database, decoded.contents, 100, makeId)).toEqual({ favourites: 0, history: 0, setlists: 0, chords: 0, collections: 0, settings: 23 });
  database.close();
});

it('merges without deleting local rows and rolls back all stores on a failed write', async () => {
  const database = await db();
  await transact(database, ['favourites', 'collections', 'setlists', 'userChords'], 'readwrite', (tx) => {
    tx.objectStore('favourites').put({ bookId: 'synthetic', number: 1, addedAt: 1 });
    tx.objectStore('collections').put({ id: 9, name: 'SYNTHETIC GROUP', createdAt: 2, syncId: 'existing-collection' });
    tx.objectStore('setlists').put({ id: 8, name: 'Existing list', createdAt: 3, syncId: 'collision' });
    tx.objectStore('userChords').put({ bookId: 'synthetic', number: 1, chordPro: '[D]local', updatedAt: 99 });
  });
  await expect(restoreBackup(database, contents, 100, () => 'collision')).rejects.toBeDefined();
  const unchanged = await exportBackup(database, 100); const before = parse(unchanged);
  expect(before.kind).toBe('ok'); if (before.kind !== 'ok') throw new Error('invalid');
  expect(before.contents.favourites).toHaveLength(1); expect(before.contents.history).toHaveLength(0); expect(before.contents.setlists).toHaveLength(1);
  const result = await restoreBackup(database, contents, 100, makeId);
  expect(result).toEqual({ favourites: 1, history: 1, setlists: 1, chords: 0, collections: 1, settings: 23 });
  const after = parse(await exportBackup(database, 100)); expect(after.kind).toBe('ok'); if (after.kind !== 'ok') throw new Error('invalid');
  expect(after.contents.favourites.find((row) => row.number === 1)?.addedAt).toBe(1n);
  expect(after.contents.collections).toHaveLength(1); expect(after.contents.collections[0].entries).toEqual([{ book: 'synthetic', number: 1 }]);
  expect(after.contents.chords[0].chordPro).toBe('[D]local');
  database.close();
});

it('rejects an unsafe Long before any user data is changed', async () => {
  const database = await db();
  await expect(restoreBackup(database, { ...contents, history: [{ book: 'synthetic', number: 7, viewedAt: 9223372036854775807n }] }, 100, makeId)).rejects.toThrow('losslessly');
  const output = parse(await exportBackup(database, 100)); expect(output.kind).toBe('ok');
  if (output.kind === 'ok') expect(output.contents.favourites).toHaveLength(0);
  database.close();
});
