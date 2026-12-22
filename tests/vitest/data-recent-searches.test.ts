import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { readRecentSearches, writeRecentSearches } from '../../src/data/recentSearches.ts';

describe('recent-search persistence', () => {
  it('persists only in the user database and round-trips the list', async () => {
    const db = await openDatabase(userSchema, new IDBFactory());
    expect(await readRecentSearches(db)).toEqual([]);
    await writeRecentSearches(db, ['zorble', 'glint']);
    expect(await readRecentSearches(db)).toEqual(['zorble', 'glint']);
    const stored = await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('recent_searches'));
    expect(stored.result).toBe('zorble\nglint');
    await writeRecentSearches(db, []);
    expect(await readRecentSearches(db)).toEqual([]);
    db.close();
  });
});
