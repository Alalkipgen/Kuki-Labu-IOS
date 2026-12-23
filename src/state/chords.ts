// Chords: the reader's own where they fit the words, else the book's, each only when every line matches (W-117).
import { forHymn, isKey, words, type Hymn, type Line } from '../domain/chordPro.ts';
import { hasChords, read } from '../domain/chordSheet.ts';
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
