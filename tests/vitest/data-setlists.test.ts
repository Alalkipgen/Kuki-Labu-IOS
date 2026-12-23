import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { openDatabase, userSchema } from '../../src/data/db.ts';
import { addSetlistEntry, createSetlist, deleteSetlist, moveSetlistEntry, importSetlist, readSetlists, removeSetlistEntry, renameSetlist } from '../../src/data/setlists.ts';

it('persists and orders setlists by composite key and deletes their rows atomically', async () => {
  const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
  expect(await createSetlist(db, '  ', 1, 'none')).toBeNull();
  const id = (await createSetlist(db, ' Test ', 2, 'one'))!;
  const other = (await createSetlist(db, 'Other', 3, 'two'))!;
  const a = { bookId: 'synthetic-a', number: 1 }, b = { bookId: 'synthetic-b', number: 1 }, c = { bookId: 'synthetic-a', number: 2 };
  await addSetlistEntry(db, id, a); await addSetlistEntry(db, id, b); await addSetlistEntry(db, id, c); await addSetlistEntry(db, id, a);
  await addSetlistEntry(db, other, a); await addSetlistEntry(db, 999, a);
  let rows = await readSetlists(db);
  expect(rows.lists.find((row) => row.id === id)).toMatchObject({ name: 'Test', syncId: 'one', createdAt: 2 });
  expect(rows.items.filter((item) => item.setlistId === id).map((item) => item.position)).toEqual([0, 1, 2]);
  expect(rows.items.filter((item) => item.setlistId === 999)).toEqual([]);
  await moveSetlistEntry(db, id, 2, 0);
  rows = await readSetlists(db);
  expect(rows.items.filter((item) => item.setlistId === id).map(({ bookId, number, position }) => ({ bookId, number, position }))).toEqual([
    { ...c, position: 0 }, { ...a, position: 1 }, { ...b, position: 2 },
  ]);
  await removeSetlistEntry(db, id, a); await renameSetlist(db, id, ' Renamed ');
  rows = await readSetlists(db); expect(rows.lists.find((row) => row.id === id)?.name).toBe('Renamed');
  expect(rows.items.filter((item) => item.setlistId === id)).toHaveLength(2);
  await deleteSetlist(db, id); rows = await readSetlists(db);
  expect(rows.lists.map((row) => row.id)).toEqual([other]);
  expect(rows.items).toEqual([{ setlistId: other, ...a, position: 0 }]); db.close();
});


it('imports a synthetic setlist in one transaction and preserves entry order', async () => {
  const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
  const keys = [{ bookId: 'synthetic', number: 2 }, { bookId: 'missing', number: 7 }];
  const id = await importSetlist(db, 'Synthetic import', keys, 20, 'import-id');
  const rows = await readSetlists(db);
  expect(rows.lists).toEqual([{ id, name: 'Synthetic import', createdAt: 20, syncId: 'import-id' }]);
  expect(rows.items).toEqual(keys.map((key, position) => ({ setlistId: id, ...key, position })));
  await expect(importSetlist(db, 'Duplicate', keys, 21, 'import-id')).rejects.toBeDefined();
  expect(await readSetlists(db)).toEqual(rows); db.close();
});
