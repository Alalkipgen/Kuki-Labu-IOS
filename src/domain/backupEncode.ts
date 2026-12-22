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

