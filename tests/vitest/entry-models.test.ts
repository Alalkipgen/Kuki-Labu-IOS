import { describe, expect, expectTypeOf, it } from 'vitest';
import type { EntryKey, EntryKeyTuple, HymnEntry, HymnText } from '../../src/models/hymn';
import type { CollectionItem, Favourite, SetlistItem, UserChords, Viewed } from '../../src/models/user';

describe('Entry models: Android identity', () => {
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
  it('connects each hymn entry to its text type', () => {
    expectTypeOf<HymnEntry['text']>().toEqualTypeOf<HymnText>();
  });
});
