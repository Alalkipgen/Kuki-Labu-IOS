// Chord palette: Android note spelling and diatonic chord suggestions (W-4).
import { isKey } from './chordPro.ts';
export const endings = ['7', 'm7', 'maj7', 'sus4', 'add9'];
const LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR_KINDS = ['', 'm', 'm', '', '', 'm', 'dim'], MINOR_KINDS = ['m', 'dim', '', 'm', 'm', '', ''];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export function scale(key: string): string[] | null {
  if (!isKey(key)) return null;
  const minor = key.endsWith('m'), letter = LETTERS.indexOf(key[0]);
  const tonic = (NATURAL[letter] + (key[1] === '#' ? 1 : key[1] === 'b' ? -1 : 0) + 12) % 12;
  return (minor ? MINOR : MAJOR).map((step, degree) => {
    const next = (letter + degree) % 7, want = (tonic + step) % 12, diff = (want - NATURAL[next] + 12) % 12;
    return diff === 0 ? LETTERS[next] : diff === 1 ? LETTERS[next] + '#' : diff === 11 ? LETTERS[next] + 'b' : (key[1] === 'b' || key[0] === 'F' ? FLATS : SHARPS)[want];
  });
}
export function inKey(key: string): string[] {
  const notes = scale(key); if (!notes) return [];
  const minor = key.endsWith('m'), kinds = minor ? MINOR_KINDS : MAJOR_KINDS;
  const chords = notes.map((note, i) => note + kinds[i]);
  return minor ? [...chords.slice(0, 5), notes[4], ...chords.slice(5)] : chords;
}
export function numerals(key: string): string[] {
  return !isKey(key) ? [] : key.endsWith('m') ? ['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII'] : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
}
export const tonic = (key: string): string | null => inKey(key)[0] ?? null;
export function signature(key: string): number {
  const notes = scale(key); if (!notes) return 0;
  const sharps = notes.filter((note) => note.endsWith('#')).length;
  return sharps || -notes.filter((note) => note.length > 1 && note.endsWith('b')).length || 0;
}
export function display(name: string): string {
  const value = name.replaceAll('#', '♯'); return value.length > 1 && value[1] === 'b' ? value[0] + '♭' + value.slice(2) : value;
}
export const root = (chord: string): string | null => /^[A-G][#b]?/.exec(chord)?.[0] ?? null;
export const withEnding = (chord: string, ending: string): string | null => { const note = root(chord); return note === null ? null : note + ending; };
export const withBass = (chord: string, bass: string): string => `${chord.split('/')[0]}/${root(bass) ?? bass}`;
