// No-space search: Android compact-line matching and UTF-16 highlight spans (W-4).
import type { EntryKey, HymnSummary } from '../models/hymn.ts';
import { text as normalize } from './normalize.ts';

export const MIN_LENGTH = 4;
export interface Entry { summary: HymnSummary; compactLines: string[] }
export interface Snippet { line: string; spans: [number, number][] }
export const compact = (normalized: string): string => normalized.replaceAll(' ', '');
export function compactQuery(normalized: string): string | null {
  const value = compact(normalized);
  return value.length >= MIN_LENGTH && !value.split('').every((ch) => /^\p{Nd}$/u.test(ch)) ? value : null;
}
export function entryOf(summary: HymnSummary, lines: string[], variants: Record<string, string>): Entry {
  return { summary, compactLines: lines.map((line) => compact(normalize(line, variants))).filter(Boolean) };
}
export function matches(entries: Entry[], query: string, bookId: string | null = null, exclude: EntryKey[] = []): Entry[] {
  const excluded = new Set(exclude.map(({ bookId: book, number }) => JSON.stringify([book, number])));
  return entries.filter(({ summary, compactLines }) => (bookId === null || summary.bookId === bookId)
    && !excluded.has(JSON.stringify([summary.bookId, summary.number])) && compactLines.some((line) => line.includes(query)));
}
// Search highlights: Kotlin lowercases one UTF-16 code unit and normalizes apostrophes.
function foldForHighlight(line: string): string {
  let result = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]; result += ['’', '‘', 'ʼ'].includes(ch) ? "'" : ch.toLowerCase().charAt(0);
  }
  return result;
}
const keeps = (ch: string): boolean => ch === "'" || /^[\p{L}\p{Nd}]$/u.test(ch);
export function spans(line: string, needle: string): [number, number][] {
  if (!needle) return [];
  const folded = foldForHighlight(line), origin: number[] = [];
  let kept = '';
  for (let i = 0; i < folded.length; i++) if (keeps(folded[i])) { origin.push(i); kept += folded[i]; }
  const result: [number, number][] = [];
  for (let from = 0;;) {
    const index = kept.indexOf(needle, from);
    if (index < 0) break;
    result.push([origin[index], origin[index + needle.length - 1]]); from = index + needle.length;
  }
  return result;
}
export function snippet(lines: string[], rawQuery: string, variants: Record<string, string>): Snippet | null {
  const query = compactQuery(normalize(rawQuery, variants));
  if (query === null) return null;
  const folded = foldForHighlight(rawQuery); let needle = '';
  for (let i = 0; i < folded.length; i++) if (keeps(folded[i])) needle += folded[i];
  for (const line of lines) if (compact(normalize(line, variants)).includes(query)) return { line, spans: spans(line, needle) };
  return null;
}
