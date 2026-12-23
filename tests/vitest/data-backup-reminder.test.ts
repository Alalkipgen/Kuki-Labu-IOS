import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { exportBackup } from '../../src/data/backupIO.ts';
import { canonicalBackup, markBackupSaved, observeBackup, REMINDER_INTERVAL, setReminderEnabled } from '../../src/data/backupReminder.ts';

const open = () => openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
const add = (db: IDBDatabase, number: number) => transact(db, 'favourites', 'readwrite', (tx) => tx.objectStore('favourites').put({ bookId: 'synthetic', number, addedAt: number }));
it('waits thirty days for real changes and persists the opt-out', async () => {
  const db = await open(), start = 100_000;
  expect(await observeBackup(db, start)).toEqual({ enabled: true, due: false });
  expect((await observeBackup(db, start + REMINDER_INTERVAL * 2)).due).toBe(false);
  await add(db, 1);
  expect((await observeBackup(db, start)).due).toBe(false);
  expect((await observeBackup(db, start + REMINDER_INTERVAL - 1)).due).toBe(false);
  expect((await observeBackup(db, start + REMINDER_INTERVAL)).due).toBe(true);
  expect(await setReminderEnabled(db, false, start + REMINDER_INTERVAL)).toEqual({ enabled: false, due: false });
  expect((await observeBackup(db, start + REMINDER_INTERVAL + 1)).enabled).toBe(false);
  expect((await setReminderEnabled(db, true, start + REMINDER_INTERVAL + 1)).due).toBe(true);
  db.close();
});
it('only clears changes included in the actual saved snapshot', async () => {
  const db = await open(), start = 100_000;
  await add(db, 1);
  const snapshot = await exportBackup(db, 123);
  await add(db, 2); // changed while the native share sheet was open
  await markBackupSaved(db, snapshot, start);
  expect((await observeBackup(db, start)).due).toBe(false);
  expect((await observeBackup(db, start + REMINDER_INTERVAL)).due).toBe(true);
  const latest = await exportBackup(db, 456);
  await markBackupSaved(db, latest, start + REMINDER_INTERVAL);
  expect((await observeBackup(db, start + REMINDER_INTERVAL * 3)).due).toBe(false);
  expect(canonicalBackup(latest)).toBe(await exportBackup(db, 0));
  db.close();
});
it('keeps previously existing data dirty until a backup is saved', async () => {
  const db = await open(); await add(db, 1);
  expect((await observeBackup(db, 1)).due).toBe(false);
  expect((await observeBackup(db, 1 + REMINDER_INTERVAL)).due).toBe(true);
  db.close();
});
it('detects backed-up settings and ignores local reminder metadata', async () => {
  const db = await open(), start = 100_000;
  const snapshot = await exportBackup(db, start);
  await markBackupSaved(db, snapshot, start);
  await setReminderEnabled(db, false, start + 1);
  await setReminderEnabled(db, true, start + 2);
  expect((await observeBackup(db, start + REMINDER_INTERVAL)).due).toBe(false);
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(22, 'reader_custom_text_size_sp'));
  expect((await observeBackup(db, start + REMINDER_INTERVAL)).due).toBe(true);
  db.close();
});
