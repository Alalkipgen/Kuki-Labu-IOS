import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { readReaderVisibility, readShowChords, writeReaderVisibility } from '../../src/data/readingSettings.ts';
import { readUserChords, saveUserChords } from '../../src/data/userChords.ts';
import { parse as parseRepeats } from '../../src/domain/repeatMarks.ts';
import { parse } from '../../src/domain/chordPro.ts';
import { write } from '../../src/domain/chordSheet.ts';
import type { HymnText } from '../../src/models/hymn.ts';
import { chordWords, draftChord, editorStart, importedSheet, readerChords } from '../../src/state/chords.ts';

const text = (extra: Partial<HymnText> = {}): HymnText => ({
  id: 'x', workTitle: 'x', tune: null, meter: null, scripture: null, topics: [], writer: null, composer: null,
  title: 'x', firstLine: 'one two', verses: [['one two']], chorus: null, chorusAfterEachVerse: false, solfa: null,
  source: 's', proofread: 0, status: 'ok', key: 'F', chords: [['[F]one two']], chorusChords: null, ...extra,
});

describe('reader chords', () => {
  const own = write('G', { verses: [[parse('one [G]two')!]], chorus: null });

  it('prefers own chords that fit, else the book chords', () => {
    expect(readerChords(text(), null)).toMatchObject({ key: 'F', hymn: { verses: [[{ marks: [{ index: 0, chord: 'F' }] }]] } });
    expect(readerChords(text(), own)).toMatchObject({ key: 'G', hymn: { verses: [[{ marks: [{ index: 4, chord: 'G' }] }]] } });
    expect(readerChords(text({ verses: [['one three']], chords: [['[F]one three']] }), own)).toMatchObject({ key: 'F' });
  });

  it('hides chords that do not match and keeps only a valid book key', () => {
    expect(readerChords(text({ chords: null }), null)).toBeNull();
    expect(readerChords(text({ chords: [['[F]other words']] }), null)).toBeNull();
    expect(readerChords(text({ key: 'F major' }), null)?.key).toBeNull();
  });

  it('turns a repeat mark into a badge and drops group braces', () => {
    const line = parse('{[F]one (2), [C]two} (2)')!;
    const words = chordWords(line, parseRepeats(line.text));
    expect(words.map((word) => word.times ?? word.pieces.map((piece) => piece.text).join(''))).toEqual(['one ', 2, 'two ', 2]);
    expect(words[1]).toMatchObject({ after: ', ', chord: null });
    expect(words[0].pieces[0]).toEqual({ chord: 'F', text: 'one ' });
  });

  it('reads own chords and the show switch from user storage', async () => {
    const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
    expect(await readShowChords(db)).toBe(true);
    expect(await readUserChords(db, { bookId: 'b', number: 1 })).toBeNull();
    await transact(db, 'userChords', 'readwrite', (tx) => tx.objectStore('userChords').put({ bookId: 'b', number: 1, chordPro: own, updatedAt: 1 }));
    expect(await readUserChords(db, { bookId: 'b', number: 1 })).toBe(own);
    await writeReaderVisibility(db, 'show_chords', false);
    expect((await readReaderVisibility(db)).show_chords).toBe(false);
  });

  it('starts the editor from own, book or blank chords and finds a key', () => {
    expect(editorStart(text(), own)).toMatchObject({ key: 'G', chords: { verses: [[{ marks: [{ chord: 'G' }] }]] } });
    expect(editorStart(text(), null).chords.verses[0][0].marks).toHaveLength(1);
    const bare = editorStart(text({ chords: null, key: null, solfa: 'Doh is Bb' }), null);
    expect(bare).toMatchObject({ key: 'Bb', chords: { verses: [[{ text: 'one two', marks: [] }]], chorus: null } });
    expect(editorStart(text({ chords: null, key: null }), null).key).toBeNull();
  });

  it('builds the palette chord from the key, the pick, its ending and bass', () => {
    const empty = { none: false, base: null, ending: null, bass: null, key: 'Am' };
    expect(draftChord(empty)).toBe('Am');
    expect(draftChord({ ...empty, base: 'G', ending: '7', bass: 'B' })).toBe('G7/B');
    expect(draftChord({ ...empty, base: 'G', none: true })).toBeNull();
    expect(draftChord({ ...empty, key: null })).toBeNull();
  });

  it('saves and removes own chords', async () => {
    const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
    const key = { bookId: 'b', number: 2 };
    await saveUserChords(db, key, own, 5);
    expect((await transact(db, 'userChords', 'readonly', (tx) => tx.objectStore('userChords').get(['b', 2]))).result).toEqual({ ...key, chordPro: own, updatedAt: 5 });
    await saveUserChords(db, key, null, 6);
    expect(await readUserChords(db, key)).toBeNull();
  });

  it('imports only a fitting chord file with chords', () => {
    expect(importedSheet('{key: D}\n{sov}\n[D]one two\n{eov}\n', text())).toContain('[D]one two');
    expect(importedSheet('{sov}\none two\n{eov}\n', text())).toBeNull();
    expect(importedSheet('{sov}\n[D]other words\n{eov}\n', text())).toBeNull();
    expect(importedSheet('not a chord file', text())).toBeNull();
  });
});
