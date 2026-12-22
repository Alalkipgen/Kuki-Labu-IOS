// Setlist share: Android file format and limits (W-4).
import type { EntryKey } from '../models/hymn.ts';
import { parseKotlinJson, type KotlinJson } from './kotlinJson.ts';
import { parseKotlinLong } from './kotlinInteger.ts';
import { trimKotlin } from './normalize.ts';
import { prettyOrderedJson, type OrderedJson } from './orderedJson.ts';

export const MAX_TEXT_CHARS = 64 * 1024;
export const MAX_ENTRIES = 500;
export const MAX_NAME_CHARS = 100;
export type Decoded = { kind: 'ok'; name: string; keys: EntryKey[] } | { kind: 'notASetlist' | 'tooLarge' };
export const boundedName = (raw: string): string => trimKotlin(trimKotlin(raw).slice(0, MAX_NAME_CHARS));
const string = (value: string): OrderedJson => ({ kind: 'string', value });
const object = (entries: [string, OrderedJson][]): OrderedJson => ({ kind: 'object', entries: new Map(entries) });
export function encode(name: string, keys: EntryKey[]): string {
  return prettyOrderedJson(object([
    ['name', string(name)], ['entries', { kind: 'array', items: keys.map((key) => {
      if (!Number.isInteger(key.number) || key.number < -2147483648 || key.number > 2147483647) throw new RangeError('Invalid Android Int');
      return object([['book', string(key.bookId)], ['number', { kind: 'number', raw: String(key.number) }]]);
    }) }],
  ]));
}
const field = <T>(node: KotlinJson, name: string, read: (node: KotlinJson) => T): T => {
  if (node.kind !== 'object') throw new TypeError('Expected object');
  const found = node.occurrences.filter(([key]) => key === name);
  if (!found.length) throw new TypeError('Missing required field');
  let value: T | undefined;
  for (const [, item] of found) value = read(item);
  return value!;
};
const text = (node: KotlinJson): string => {
  if (node.kind !== 'primitive' || !node.quoted) throw new TypeError('Expected string');
  return node.text;
};
const number = (node: KotlinJson): number => {
  if (node.kind !== 'primitive') throw new TypeError('Expected integer');
  const value = parseKotlinLong(node.raw);
  if (value === null || value < -2147483648n || value > 2147483647n) throw new TypeError('Invalid Android Int');
  return Number(value);
};
export function parse(raw: string): Decoded {
  if (raw.length > MAX_TEXT_CHARS) return { kind: 'tooLarge' };
  try {
    const input = parseKotlinJson(trimKotlin(raw));
    const name = boundedName(field(input, 'name', text));
    const entries = field(input, 'entries', (node) => {
      if (node.kind !== 'array') throw new TypeError('Expected array');
      return node.items.map((item) => ({ bookId: field(item, 'book', text), number: field(item, 'number', number) }));
    });
    if (!name) return { kind: 'notASetlist' };
    const seen = new Set<string>();
    const keys = entries.flatMap((entry) => {
      const bookId = trimKotlin(entry.bookId);
      if (!bookId || entry.number <= 0) return [];
      const key = JSON.stringify([bookId, entry.number]);
      if (seen.has(key)) return [];
      seen.add(key); return [{ bookId, number: entry.number }];
    });
    if (keys.length > MAX_ENTRIES) return { kind: 'tooLarge' };
    return { kind: 'ok', name, keys };
  } catch { return { kind: 'notASetlist' }; }
}
export function decode(raw: string): { name: string; keys: EntryKey[] } | null {
  const result = parse(raw);
  return result.kind === 'ok' ? { name: result.name, keys: result.keys } : null;
}
