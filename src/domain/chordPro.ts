// ChordPro: Android-compatible validation, alignment and word pieces (W-4).
export interface Mark { index: number; chord: string }
export interface Line { text: string; marks: Mark[] }
export interface Hymn { verses: Line[][]; chorus: Line[] | null }
export interface Piece { chord: string | null; text: string }
const chord = /^[A-G][#b]?(?:m|maj|min|dim|aug|sus|add)?\d*(?:(?:sus|add|maj)\d+)*(?:\/[A-G][#b]?)?$/;
const key = /^[A-G][#b]?m?$/;
const fullMatch = (pattern: RegExp, value: string): boolean => pattern.exec(value)?.[0] === value;
export const isChord = (token: string): boolean => fullMatch(chord, token);
export const isKey = (value: string): boolean => fullMatch(key, value);
export function parse(line: string): Line | null {
  let text = ''; const marks: Mark[] = [];
  for (let i = 0; i < line.length;) {
    if (line[i] === '[') {
      const close = line.indexOf(']', i + 1);
      if (close < 0) return null;
      const value = line.slice(i + 1, close);
      if (!isChord(value)) return null;
      marks.push({ index: text.length, chord: value }); i = close + 1;
    } else if (line[i] === ']') return null;
    else text += line[i++];
  }
  return { text, marks };
}
const align = (lyrics: string[], chordLines: string[]): Line[] | null => {
  if (lyrics.length !== chordLines.length) return null;
  const result: Line[] = [];
  for (let i = 0; i < lyrics.length; i++) {
    const line = parse(chordLines[i]);
    if (!line || line.text !== lyrics[i]) return null;
    result.push(line);
  }
  return result;
};
export function forHymn(verses: string[][], chords: string[][] | null, chorus: string[] | null, chorusChords: string[] | null): Hymn | null {
  if (!chords || chords.length !== verses.length) return null;
  const result: Line[][] = [];
  for (let i = 0; i < verses.length; i++) {
    const verse = align(verses[i], chords[i]);
    if (!verse) return null;
    result.push(verse);
  }
  let chorusLines: Line[] | null = null;
  if (chorusChords !== null) {
    if (chorus === null || !(chorusLines = align(chorus, chorusChords))) return null;
  }
  return { verses: result, chorus: chorusLines };
}
export function words(line: Line): Piece[][] {
  const at = new Map<number, string[]>();
  for (const mark of line.marks) at.set(mark.index, [...(at.get(mark.index) ?? []), mark.chord]);
  const output: Piece[][] = []; let word: Piece[] = [], currentChord: string | null = null, text = '';
  const endPiece = () => {
    if (text || currentChord !== null) word.push({ chord: currentChord, text });
    text = ''; currentChord = null;
  };
  for (let i = 0; i <= line.text.length; i++) {
    const chords = at.get(i);
    if (chords) { endPiece(); currentChord = chords.join(' '); }
    if (i === line.text.length) break;
    text += line.text[i];
    if (line.text[i] === ' ' && (i + 1 === line.text.length || line.text[i + 1] !== ' ')) {
      endPiece(); output.push(word); word = [];
    }
  }
  endPiece(); if (word.length) output.push(word);
  return output;
}
