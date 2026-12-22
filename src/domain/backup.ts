// Backup encoding: field order, defaults and formatting follow Android Backup.kt.
import type { BackupContents, BackupEntry, BackupCollection, BackupSetlist } from '../models/backup.ts';
import { prettyOrderedJson, type OrderedJson } from './orderedJson.ts';

export const APP = 'kuki-labu';
export const FORMAT = 2;
export const MAX_TEXT_CHARS = 8 * 1024 * 1024;
export const MAX_ROWS = 20_000;
export const MAX_CHORD_CHARS = 64 * 1024;

const object = (entries: [string, OrderedJson][]): OrderedJson => ({ kind: 'object', entries: new Map(entries) });
const array = (items: OrderedJson[]): OrderedJson => ({ kind: 'array', items });
const string = (value: string): OrderedJson => ({ kind: 'string', value });
const int = (value: number): OrderedJson => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) throw new RangeError('Invalid Android Int');
  return { kind: 'number', raw: String(value) };
};
const long = (value: bigint): OrderedJson => {
  if (value < -(1n << 63n) || value > (1n << 63n) - 1n) throw new RangeError('Invalid Android Long');
  return { kind: 'number', raw: String(value) };
};
const entry = ({ book, number }: BackupEntry): OrderedJson => object([['book', string(book)], ['number', int(number)]]);
const namedList = ({ name, createdAt, entries }: BackupSetlist | BackupCollection): OrderedJson => object([
  ['name', string(name)], ['createdAt', long(createdAt)], ['entries', array(entries.map(entry))],
]);
export function formatFor(collections: BackupCollection[]): number { return collections.length ? FORMAT : 1; }
export function encode(contents: BackupContents): string {
  return prettyOrderedJson(object([
    ['app', string(contents.app)], ['format', int(contents.format)], ['createdAt', long(contents.createdAt)],
    ['favourites', array(contents.favourites.map((x) => object([['book', string(x.book)], ['number', int(x.number)], ['addedAt', long(x.addedAt)]])))],
    ['history', array(contents.history.map((x) => object([['book', string(x.book)], ['number', int(x.number)], ['viewedAt', long(x.viewedAt)]])))],
    ['setlists', array(contents.setlists.map(namedList))],
    ['chords', array(contents.chords.map((x) => object([['book', string(x.book)], ['number', int(x.number)], ['chordPro', string(x.chordPro)], ['updatedAt', long(x.updatedAt)]])))],
    ['settings', object([...contents.settings])], ['collections', array(contents.collections.map(namedList))],
  ]));
}

import { parseKotlinJson, type KotlinJson } from './kotlinJson.ts';
import { parseKotlinLong } from './kotlinInteger.ts';
import { trimKotlin } from './normalize.ts';
import type { BackupSetting } from '../models/backup.ts';

export type Decoded = { kind: 'ok'; contents: BackupContents } | { kind: 'notABackup' | 'tooNew' | 'tooLarge' };
const fields = (value: KotlinJson): [string, KotlinJson][] => {
  if (value.kind !== 'object') throw new TypeError('Expected object');
  return value.occurrences;
};
const field = <T>(value: KotlinJson, name: string, decode: (node: KotlinJson | undefined) => T): T => {
  const matches = fields(value).filter(([key]) => key === name);
  if (!matches.length) return decode(undefined);
  let result: T | undefined;
  for (const [, node] of matches) result = decode(node);
  return result!;
};
const list = (value: KotlinJson): KotlinJson[] => {
  if (value.kind !== 'array') throw new TypeError('Expected array');
  return value.items;
};
const str = (value: KotlinJson | undefined): string => {
  if (!value || value.kind !== 'primitive' || !value.quoted) throw new TypeError('Expected string');
  return value.text;
};
const numberValue = (value: KotlinJson | undefined, bits: 32 | 64, fallback?: bigint): bigint => {
  if (value === undefined && fallback !== undefined) return fallback;
  if (!value || value.kind !== 'primitive') throw new TypeError('Expected integer');
  const num = parseKotlinLong(value.raw);
  if (num === null || (bits === 32 && (num < -2147483648n || num > 2147483647n))) throw new TypeError('Invalid integer');
  return num;
};
const entries = (value: KotlinJson | undefined): BackupEntry[] => value === undefined ? [] : list(value).map((v) => {
  return { book: field(v, 'book', str), number: field(v, 'number', (x) => Number(numberValue(x, 32))) };
});
const safeEntries = (values: BackupEntry[]) => {
  const seen = new Set<string>();
  return values.filter((x) => {
    const key = JSON.stringify([x.book, x.number]);
    if (!trimKotlin(x.book) || x.number <= 0 || seen.has(key)) return false;
    seen.add(key); return true;
  });
};
const numericSetting = (raw: string): string | null => {
  if (/^[+-]?\d+$/.test(raw)) {
    const value = BigInt(raw);
    if (value >= -(1n << 63n) && value <= (1n << 64n) - 1n) return String(value);
  }
  if (/^[+-]?(?:NaN|Infinity)$/.test(raw)) return raw.replace(/^\+/, '');
  const suffixFree = raw.replace(/[fFdD]$/, '');
  const hex = /^([+-]?)0[xX]([0-9a-fA-F]+)(?:\.([0-9a-fA-F]*))?[pP]([+-]?\d+)$/.exec(suffixFree);
  let value: number;
  if (hex) {
    const fraction = hex[3] ?? '';
    value = Number(BigInt(`0x${hex[2]}${fraction}`)) * 2 ** (Number(hex[4]) - 4 * fraction.length);
    if (hex[1] === '-') value = -value;
  } else {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(suffixFree)) return null;
    value = Number(suffixFree);
  }
  if (!Number.isFinite(value)) return value < 0 ? '-Infinity' : 'Infinity';
  if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';
  const absolute = Math.abs(value);
  if (absolute >= 1e7 || absolute < 1e-3) {
    const [mantissa, exponent] = value.toExponential().split('e');
    return `${mantissa.includes('.') ? mantissa : `${mantissa}.0`}E${Number(exponent)}`;
  }
  const result = String(value);
  return result.includes('.') ? result : `${result}.0`;
};
const settings = (value: KotlinJson | undefined): Map<string, BackupSetting> => {
  if (value === undefined) return new Map();
  const result = new Map<string, BackupSetting>();
  for (const [key, item] of fields(value)) {
    if (item.kind !== 'primitive') throw new TypeError('Invalid setting');
    let setting: BackupSetting;
    if (item.quoted) setting = { kind: 'string', value: item.text };
    else if (item.raw === 'true' || item.raw === 'false') setting = { kind: 'boolean', value: item.raw === 'true' };
    else if (item.raw === 'null') setting = { kind: 'null' };
    else {
      const numeric = numericSetting(item.raw);
      setting = numeric === null ? { kind: 'string', value: item.text } : { kind: 'number', raw: numeric };
    }
    result.set(key, setting);
  }
  return result;
};
export function parse(text: string): Decoded {
  if (text.length > MAX_TEXT_CHARS) return { kind: 'tooLarge' };
  try {
    const root = parseKotlinJson(trimKotlin(text).replace(/^\uFEFF/, ''));
    const app = field(root, 'app', str);
    const format = field(root, 'format', (v) => Number(numberValue(v, 32)));
    const createdAt = field(root, 'createdAt', (v) => numberValue(v, 64, 0n));
    const rows = <T>(key: string, decode: (node: KotlinJson) => T): T[] => field(root, key, (v) => v === undefined ? [] : list(v).map(decode));
    const key = (v: KotlinJson): BackupEntry => ({ book: field(v, 'book', str), number: field(v, 'number', (x) => Number(numberValue(x, 32))) });
    const favourites = rows('favourites', (v) => ({ ...key(v), addedAt: field(v, 'addedAt', (x) => numberValue(x, 64, 0n)) }));
    const history = rows('history', (v) => ({ ...key(v), viewedAt: field(v, 'viewedAt', (x) => numberValue(x, 64, 0n)) }));
    const chords = rows('chords', (v) => ({ ...key(v), chordPro: field(v, 'chordPro', str), updatedAt: field(v, 'updatedAt', (x) => numberValue(x, 64, 0n)) }));
    const named = (name: string) => rows(name, (v) => ({ name: field(v, 'name', str), createdAt: field(v, 'createdAt', (x) => numberValue(x, 64, 0n)), entries: field(v, 'entries', entries) }));
    const setlists = named('setlists'), collections = named('collections'), storedSettings = field(root, 'settings', settings);
    if (app !== APP || format < 1) return { kind: 'notABackup' };
    if (format > FORMAT) return { kind: 'tooNew' };
    const rowCount = favourites.length + history.length + chords.length + setlists.length + collections.length + storedSettings.size + [...setlists, ...collections].reduce((n, x) => n + x.entries.length, 0);
    if (rowCount > MAX_ROWS) return { kind: 'tooLarge' };
    const cleanKeyed = <T extends BackupEntry>(data: T[]) => {
      const accepted = new Set(safeEntries(data).map((x) => JSON.stringify([x.book, x.number])));
      const seen = new Set<string>();
      return data.filter((v) => { const k = JSON.stringify([v.book, v.number]); if (!accepted.has(k) || seen.has(k)) return false; seen.add(k); return true; });
    };
    const cleanNamed = (data: BackupSetlist[], limit: number) => data.map((x) => ({ ...x, name: trimKotlin(trimKotlin(x.name).slice(0, 100)), entries: safeEntries(x.entries).slice(0, limit) })).filter((x) => x.name);
    return { kind: 'ok', contents: { app, format, createdAt, favourites: cleanKeyed(favourites), history: cleanKeyed(history), setlists: cleanNamed(setlists, 500), chords: cleanKeyed(chords.filter((x) => trimKotlin(x.chordPro) && x.chordPro.length <= MAX_CHORD_CHARS)), settings: storedSettings, collections: cleanNamed(collections, Infinity) } };
  } catch { return { kind: 'notABackup' }; }
}
