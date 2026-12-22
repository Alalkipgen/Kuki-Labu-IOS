// Share text: format synthetic or user-selected entries with Android section ordering (W-4).
import type { HymnText } from '../models/hymn.ts';
import { trimKotlin } from './normalize.ts';
type ShareEntry = { number: number; text: Pick<HymnText, 'title' | 'verses' | 'chorus' | 'chorusAfterEachVerse'> };
const header = (entry: ShareEntry): string => `${entry.number}. ${entry.text.title}`;
const nonblank = (value: string | null | undefined): value is string => value != null && trimKotlin(value).length > 0;
export function hymn(entry: ShareEntry): string {
  const stanza = entry.text.verses[0] ?? [];
  return header(entry) + (stanza.length ? `\n\n${stanza.join('\n')}` : '');
}
export function fullHymn(entry: ShareEntry, chorusLabel: string | null = null): string {
  let output = header(entry);
  const { verses, chorus, chorusAfterEachVerse } = entry.text;
  const addChorus = () => { if (chorus?.length) output += `\n\n${nonblank(chorusLabel) ? chorusLabel + '\n' : ''}${chorus.join('\n')}`; };
  verses.forEach((stanza, index) => {
    if (stanza.length) output += `\n\n${index + 1}\n${stanza.join('\n')}`;
    if (chorus?.length && (chorusAfterEachVerse || index === 0)) addChorus();
  });
  if (!verses.length) addChorus();
  return output;
}
export function section(entry: ShareEntry, bookTitle: string | null, label: string | null, lines: readonly string[]): string {
  return header(entry) + (nonblank(bookTitle) ? ` — ${bookTitle}` : '') + (nonblank(label) ? `\n\n${label}` : '') + (lines.length ? `\n\n${lines.join('\n')}` : '');
}
export function sections(entry: ShareEntry): { verse: number | null; lines: string[] }[] {
  const result: { verse: number | null; lines: string[] }[] = [], { verses, chorus } = entry.text;
  verses.forEach((stanza, index) => {
    if (stanza.length) result.push({ verse: index + 1, lines: stanza });
    if (index === 0 && chorus?.length) result.push({ verse: null, lines: chorus });
  });
  if (!verses.length && chorus?.length) result.push({ verse: null, lines: chorus });
  return result;
}
