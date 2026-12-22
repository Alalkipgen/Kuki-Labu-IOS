import { describe, expect, expectTypeOf, it } from 'vitest';
import type { EntryKey, EntryKeyTuple, HymnEntry, HymnText } from '../../src/models/hymn';
import type { CollectionItem, Favourite, SetlistItem, UserChords, Viewed } from '../../src/models/user';
import type { BackupContents, BackupEntry } from '../../src/models/backup';

describe('Entry models: Android identity and backup shape', () => {
  it('requires book and number on every entry-keyed user row', () => {
    expectTypeOf<Favourite>().toMatchTypeOf<EntryKey>();
    expectTypeOf<Viewed>().toMatchTypeOf<EntryKey>();
    expectTypeOf<SetlistItem>().toMatchTypeOf<EntryKey>();
    expectTypeOf<CollectionItem>().toMatchTypeOf<EntryKey>();
    expectTypeOf<UserChords>().toMatchTypeOf<EntryKey>();
    const key: EntryKey = { bookId: 'synthetic-book', number: 1 };
    const tuple: EntryKeyTuple = [key.bookId, key.number];
    expect(tuple).toEqual(['synthetic-book', 1]);
  });
  it('models backup book fields separately from local entry keys', () => {
    const item: BackupEntry = { book: 'synthetic-book', number: 1 };
    const backup: BackupContents = { app: 'kuki-labu', format: 1, createdAt: 0, favourites: [], history: [], setlists: [], chords: [], settings: {}, collections: [] };
    expect(item.book).toBe('synthetic-book');
    expect(backup.collections).toEqual([]);
    expectTypeOf<HymnEntry['text']>().toEqualTypeOf<HymnText>();
  });
});
