import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { openDatabase, userSchema } from '../../src/data/db.ts';
import { clearHistory, readHistory, recordHistory, removeHistory, restoreHistory } from '../../src/data/history.ts';

it('records, prunes and restores history without replacing a newer view', async () => {
  const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
  for (let number = 1; number <= 105; number++) await recordHistory(db, { bookId: 'synthetic', number }, number);
  let rows = await readHistory(db);
  expect(rows).toHaveLength(100); expect(rows[0].number).toBe(105); expect(rows.at(-1)?.number).toBe(6);
  const snapshot = await clearHistory(db); expect(await readHistory(db)).toEqual([]);
  await recordHistory(db, { bookId: 'synthetic', number: 105 }, 1000);
  await restoreHistory(db, snapshot);
  rows = await readHistory(db); expect(rows).toHaveLength(100); expect(rows[0]).toEqual({ bookId: 'synthetic', number: 105, viewedAt: 1000 });
  await removeHistory(db, { bookId: 'synthetic', number: 105 });
  expect((await readHistory(db)).some((row) => row.number === 105)).toBe(false);
  db.close();
});
