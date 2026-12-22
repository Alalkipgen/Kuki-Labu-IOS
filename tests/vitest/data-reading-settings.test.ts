import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { readRepeatChorusFull, readShowSolfa } from '../../src/data/readingSettings.ts';

describe('reader chorus setting', () => {
  it('defaults to full and reads an explicit boolean from user storage', async () => {
    const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
    expect(await readRepeatChorusFull(db)).toBe(true);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(false, 'repeat_chorus_full'));
    expect(await readRepeatChorusFull(db)).toBe(false);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put('false', 'repeat_chorus_full'));
    expect(await readRepeatChorusFull(db)).toBe(true);
    expect(await readShowSolfa(db)).toBe(true);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(false, 'show_solfa'));
    expect(await readShowSolfa(db)).toBe(false);
    db.close();
  });
});
