// Chords: the reader's own where they fit the words, else the book's, each only when every line matches (W-117).
import { forHymn, isKey, words, type Hymn, type Line } from '../domain/chordPro.ts';
import { blank, hasChords, keyFromSolfa, read, write } from '../domain/chordSheet.ts';
import { tonic, withBass, withEnding } from '../domain/chordPalette.ts';
import { trimKotlin } from '../domain/normalize.ts';
import type { HymnText } from '../models/hymn.ts';

export interface ReaderChords { hymn: Hymn; key: string | null }

export function readerChords(text: HymnText, ownSheet: string | null): ReaderChords | null {
  const own = ownSheet === null ? null : read(ownSheet, text.verses, text.chorus);
  if (own && hasChords(own.chords)) return { hymn: own.chords, key: own.key };
  const book = forHymn(text.verses, text.chords, text.chorus, text.chorusChords);
  return book && { hymn: book, key: text.key !== null && isKey(text.key) ? text.key : null };
}

// A repeat mark standing as a word of a chorded line: "(2)", "(2).", "}(2)".
const MARK_WORD = /^\}?\(([2-9])\)([.,;:!?]*)$/;

export function chordWords(line: Line, marks: { hasMarks: boolean; opensGroup: boolean; groupTimes: number | null }) {
  const inGroup = marks.opensGroup || marks.groupTimes !== null;
  return words(line).map((word) => {
    const mark = marks.hasMarks ? MARK_WORD.exec(trimKotlin(word.map((piece) => piece.text).join(''))) : null;
    if (mark) return { times: Number(mark[1]), after: mark[2] + ' ', chord: word.find((piece) => piece.chord !== null)?.chord ?? null, pieces: [] };
    const pieces = word.map((piece) => ({ chord: piece.chord, text: inGroup ? piece.text.replace(/[{}]/g, '') : piece.text }));
    return { times: null, after: '', chord: null, pieces: pieces.filter((piece) => piece.text || piece.chord !== null) };
  });
}

// The editor starts from the reader's own chords, else the book's, else none; the key from the first that knows it.
export function editorStart(text: HymnText, ownSheet: string | null): { chords: Hymn; key: string | null } {
  const own = ownSheet === null ? null : read(ownSheet, text.verses, text.chorus);
  const chords = own?.chords ?? forHymn(text.verses, text.chords, text.chorus, text.chorusChords) ?? blank(text.verses, text.chorus);
  const key = (own && hasChords(own.chords) ? own.key : null) ?? (text.key !== null && isKey(text.key) ? text.key : null) ?? keyFromSolfa(text.solfa);
  return { chords, key };
}

/** The twelve major keys, then the twelve minor ones from A minor (Android CHORD_KEYS). */
export const CHORD_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B', 'Am', 'Bbm', 'Bm', 'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m'];

/** The chord the palette would write: none, the picked chord with its ending and bass, else the key's I chord. */
export function draftChord(draft: { none: boolean; base: string | null; ending: string | null; bass: string | null; key: string | null }): string | null {
  if (draft.none) return null;
  if (draft.base === null) return draft.key === null ? null : tonic(draft.key);
  const ended = draft.ending === null ? draft.base : withEnding(draft.base, draft.ending) ?? draft.base;
  return draft.bass === null ? ended : withBass(ended, draft.bass);
}

// An imported .cho file becomes the reader's own chords only when it fits these words and has chords.
export function importedSheet(content: string, text: HymnText): string | null {
  const parsed = read(content, text.verses, text.chorus);
  return parsed && hasChords(parsed.chords) ? write(parsed.key, parsed.chords) : null;
}
