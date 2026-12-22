// Search snippet: Android phrase-first selection and UTF-16 highlight offsets (W-4).
import { text as normalize } from './normalize.ts';
export interface Span { start: number; endExclusive: number }
export interface Result { line: string; spans: Span[] }
function fold(line: string): string {
  let result = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    result += ['’', '‘', 'ʼ'].includes(ch) ? "'" : ch.toLowerCase().charAt(0);
  }
  return result;
}
function occurrences(line: string, needle: string): Span[] {
  if (!needle) return [];
  const hay = fold(line), spans: Span[] = [];
  for (let from = 0;;) {
    const index = hay.indexOf(needle, from);
    if (index < 0) return spans;
    spans.push({ start: index, endExclusive: index + needle.length });
    from = index + needle.length;
  }
}
function tokenSpans(line: string, tokens: string[]): Span[] {
  const seen = new Set<string>(), spans: Span[] = [];
  for (const token of tokens) for (const span of occurrences(line, token)) {
    const key = `${span.start}:${span.endExclusive}`;
    if (!seen.has(key)) { seen.add(key); spans.push(span); }
  }
  return spans.sort((a, b) => a.start - b.start);
}
export function find(lines: string[], rawQuery: string, variants: Record<string, string>): Result | null {
  const query = normalize(rawQuery, variants);
  if (query.length < 3) return null;
  const tokens = [...new Set(query.split(' ').filter((token) => token.length >= 3))];
  if (!tokens.length) return null;
  const normalized = lines.map((line) => normalize(line, variants));
  const phrase = normalized.findIndex((line) => line.includes(query));
  if (phrase >= 0) {
    const spans = occurrences(lines[phrase], query);
    return { line: lines[phrase], spans: spans.length ? spans : tokenSpans(lines[phrase], tokens) };
  }
  for (let i = 0; i < lines.length; i++) {
    const matched = tokens.filter((token) => normalized[i].includes(token));
    if (matched.length) return { line: lines[i], spans: tokenSpans(lines[i], matched) };
  }
  return null;
}
export function windowSnippet(line: string, spans: Span[], lead = 18): Result {
  if (!spans.length) return { line, spans };
  const first = Math.min(...spans.map((span) => span.start));
  if (first <= lead + 6) return { line, spans };
  const index = first - lead;
  const space = index < 0 ? -1 : line.lastIndexOf(' ', index);
  const cut = space > 0 ? space + 1 : index, shift = cut - 1;
  return { line: '…' + line.slice(cut), spans: spans.map(({ start, endExclusive }) => ({ start: start - shift, endExclusive: endExclusive - shift })) };
}
