// Chord sheet: Android ChordPro import, alignment and editing (W-4).
import { isKey, parse, type Hymn, type Line } from './chordPro.ts';
import { trimKotlin } from './normalize.ts';
export interface Parsed { key: string | null; chords: Hymn }
export interface Word { text: string; at: number; span: [number, number] }
// Chord sheet: Java regex word boundaries include Unicode letters and attached marks.
function javaWordAt(text: string, index: number): boolean {
  if (index < 0 || index >= text.length) return false;
  const char = String.fromCodePoint(text.codePointAt(index)!);
  if (/^[\p{L}\p{Nd}_]$/u.test(char)) return true;
  if (!/^\p{Mn}$/u.test(char)) return false;
  const prefix = Array.from(text.slice(0, index));
  while (prefix.length && /^\p{Mn}$/u.test(prefix[prefix.length - 1])) prefix.pop();
  return !!prefix.length && /^[\p{L}\p{Nd}]$/u.test(prefix[prefix.length - 1]);
}
function javaWordBefore(text: string, index: number): boolean {
  if (index <= 0) return false;
  const prefix = Array.from(text.slice(0, index));
  return javaWordAt(text, index - prefix[prefix.length - 1].length);
}
export function keyFromSolfa(solfa: string | null): string | null {
  if (solfa === null) return null;
  const pattern = /Do[hd][ \t\n\v\f\r]+is[ \t\n\v\f\r]+([A-Ga-g])(?:[ \t\n\v\f\r]*([♭♯#]|b(?![a-z])))?/g;
  for (const match of solfa.matchAll(pattern)) {
    if (javaWordBefore(solfa, match.index)) continue;
    return match[1].toUpperCase() + (match[2] === '♭' || match[2] === 'b' ? 'b' : match[2] === '♯' || match[2] === '#' ? '#' : '');
  }
  return null;
}
export const blank = (verses: string[][], chorus: string[] | null): Hymn => ({ verses: verses.map((stanza) => stanza.map((text) => ({ text, marks: [] }))), chorus: chorus?.map((text) => ({ text, marks: [] })) ?? null });
export const hasChords = (hymn: Hymn): boolean => [...hymn.verses.flat(), ...(hymn.chorus ?? [])].some((line) => line.marks.length > 0);
export function lineText(line: Line): string {
  let result = '', at = 0;
  for (const mark of [...line.marks].sort((a, b) => a.index - b.index)) {
    if (mark.index < at || mark.index > line.text.length) throw new RangeError('Invalid chord position');
    result += line.text.slice(at, mark.index) + `[${mark.chord}]`; at = mark.index;
  }
  return result + line.text.slice(at);
}
export function write(key: string | null, chords: Hymn, title: string | null = null): string {
  let result = (title === null ? '' : `{title: ${title}}\n`) + (key === null ? '' : `{key: ${key}}\n`);
  chords.verses.forEach((stanza, i) => { result += `\n{start_of_verse: ${i + 1}}\n${stanza.map((line) => lineText(line) + '\n').join('')}{end_of_verse}\n`; });
  if (chords.chorus !== null) result += `\n{start_of_chorus}\n${chords.chorus.map((line) => lineText(line) + '\n').join('')}{end_of_chorus}\n`;
  return result;
}
const MARK = /^\{Refrain\}-?|^\(Refrain\)|\}[ \t\n\v\f\r]*\(?\d+\)?[ \t\n\v\f\r]*$|\([ \t\n\v\f\r]*(?:x[ \t\n\v\f\r]*)?\d+[ \t\n\v\f\r]*(?:vei|times?)?[ \t\n\v\f\r]*\)|(\d+[ \t\n\v\f\r]*x|x[ \t\n\v\f\r]*\d+)|[{}]/gi;
function wordChars(text: string): number[] {
  const masked = text.replace(MARK, (value, numeric: string | undefined, offset: number) =>
    numeric && (javaWordBefore(text, offset) || javaWordAt(text, offset + value.length)) ? value : ' '.repeat(value.length));
  const result: number[] = [];
  for (let i = 0; i < masked.length; i++) if (trimKotlin(masked[i]) !== '') result.push(i);
  return result;
}
function rebase(line: Line, lyric: string): Line | null {
  if (line.text === lyric) return line;
  const from = wordChars(line.text), to = wordChars(lyric);
  if (from.length !== to.length || from.some((index, i) => line.text[index] !== lyric[to[i]])) return null;
  return { text: lyric, marks: line.marks.map((mark) => {
    const before = from.filter((index) => index < mark.index).length;
    const at = before < from.length && from[before] === mark.index ? to[before] : before > 0 ? to[before - 1] + 1 : to[0] ?? 0;
    return { index: at, chord: mark.chord };
  }) };
}
function fit(read: Line[], lyrics: string[]): Line[] | null {
  if (read.length !== lyrics.length) return null;
  const out: Line[] = [];
  for (let i = 0; i < read.length; i++) { const line = rebase(read[i], lyrics[i]); if (line === null) return null; out.push(line); }
  return out;
}
export function read(text: string, verses: string[][], chorus: string[] | null): Parsed | null {
  let key: string | null = null, inChorus = false, section: Line[] | null = null, readChorus: Line[] | null = null;
  const readVerses: Line[][] = [];
  for (const line of text.split(/\r\n|\n|\r/)) {
    const directive = /^\{[ \t\n\v\f\r]*([A-Za-z_]+)[ \t\n\v\f\r]*(?::[ \t\n\v\f\r]*(.*?))?[ \t\n\v\f\r]*\}$/.exec(trimKotlin(line));
    if (directive && directive[0] === trimKotlin(line)) {
      const value = directive[2] ?? '';
      switch (directive[1].toLowerCase()) {
        case 'key': key = isKey(value) ? value : null; break;
        case 'start_of_verse': case 'sov': section = []; inChorus = false; break;
        case 'start_of_chorus': case 'soc': section = []; inChorus = true; break;
        case 'end_of_verse': case 'eov': case 'end_of_chorus': case 'eoc':
          if (section === null) return null;
          if (inChorus) readChorus = section; else readVerses.push(section);
          section = null; break;
      }
      continue;
    }
    if (section === null) { if (!trimKotlin(line)) continue; return null; }
    const parsed = parse(line); if (parsed === null) return null; section.push(parsed);
  }
  if (section !== null || readVerses.length !== verses.length || (readChorus !== null) !== (chorus !== null)) return null;
  const fitted: Line[][] = [];
  for (let i = 0; i < verses.length; i++) { const stanza = fit(readVerses[i], verses[i]); if (stanza === null) return null; fitted.push(stanza); }
  const fittedChorus = chorus === null ? null : fit(readChorus!, chorus);
  if (chorus !== null && fittedChorus === null) return null;
  return { key, chords: { verses: fitted, chorus: fittedChorus } };
}
export const outOfDate = (text: string | null, verses: string[][], chorus: string[] | null): boolean => text !== null && read(text, verses, chorus) === null;
export function words(text: string): Word[] {
  const found: { text: string; at: number }[] = [];
  for (const match of text.matchAll(/[^ \t\n\v\f\r]+/g)) {
    const lead = match[0].startsWith('{') ? 1 : 0, word = match[0].slice(lead).replace(/}$/, '');
    if (word && !/^}?\([2-9]\)[.,;:!?]*$/.test(word)) found.push({ text: word, at: match.index + lead });
  }
  return found.map((word, i) => ({ ...word, span: [i === 0 ? 0 : word.at, i === found.length - 1 ? text.length : found[i + 1].at - 1] }));
}
export function chordOver(line: Line, word: Word): string | null {
  const chords = line.marks.filter((mark) => mark.index >= word.span[0] && mark.index <= word.span[1]).map((mark) => mark.chord);
  return chords.length ? chords.join(' ') : null;
}
export function withChord(hymn: Hymn, verse: number, line: number, word: Word, chord: string | null): Hymn {
  const edit = (lines: Line[]): Line[] => lines.map((item, i) => {
    if (i !== line) return item;
    const marks = item.marks.filter((mark) => mark.index < word.span[0] || mark.index > word.span[1]);
    if (chord !== null) marks.push({ index: word.at, chord });
    return { ...item, marks: marks.sort((a, b) => a.index - b.index) };
  });
  return verse < 0 ? { ...hymn, chorus: hymn.chorus === null ? null : edit(hymn.chorus) } : { ...hymn, verses: hymn.verses.map((stanza, i) => i === verse ? edit(stanza) : stanza) };
}
export function fileName(number: number, title: string): string {
  let safe = '';
  for (let i = 0; i < title.length; i++) if (/^[\p{L}\p{Nd} '\-]$/u.test(title[i])) safe += title[i];
  safe = trimKotlin(trimKotlin(safe.replace(/ +/g, ' ')).slice(0, 48));
  return safe ? `${number} ${safe}.cho` : `${number}.cho`;
}
