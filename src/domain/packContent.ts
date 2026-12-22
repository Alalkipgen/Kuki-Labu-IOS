// Pack content: decoding as kotlinx does with PackModels.kt and the derivation in Android's
// PackImporter.kt and HymnRepository.kt (W-4). No storage or platform access.
import type { BookInfo, HymnSummary, HymnText } from '../models/hymn.ts';
import type { CorpusRows, HymnPack, PackBook, PackEntry, PackPerson, PackSong, PackWork } from '../models/pack.ts';
import { parseKotlinLong } from './kotlinInteger.ts';
import { parseKotlinJson, type KotlinJson } from './kotlinJson.ts';
import { text as normalize } from './normalize.ts';
import { strip } from './repeatMarks.ts';
import type { SearchDocument } from './searchIndex.ts';
import { snippetLines, type SearchRecord } from './searchService.ts';

// Decoding: unknown keys are ignored, a missing key takes Kotlin's default, a wrong type fails.
type Decoder<T> = (node: KotlinJson) => T;
type Read = <T>(name: string, decoder: Decoder<T>, ...fallback: T[]) => T;
function fail(): never { throw new TypeError('unreadable pack'); }
const string: Decoder<string> = (node) => node.kind === 'primitive' && node.quoted ? node.text : fail();
const int: Decoder<number> = (node) => {
  const value = node.kind === 'primitive' ? parseKotlinLong(node.text) : null;
  return value !== null && value >= -2147483648n && value <= 2147483647n ? Number(value) : fail();
};
const boolean: Decoder<boolean> = (node) =>
  node.kind === 'primitive' && (node.text === 'true' || node.text === 'false') ? node.text === 'true' : fail();
const nullable = <T>(decoder: Decoder<T>): Decoder<T | null> => (node) =>
  node.kind === 'primitive' && !node.quoted && node.raw === 'null' ? null : decoder(node);
const list = <T>(decoder: Decoder<T>): Decoder<T[]> => (node) => node.kind === 'array' ? node.items.map(decoder) : fail();
const stringMap: Decoder<Record<string, string>> = (node) => node.kind === 'object'
  ? Object.fromEntries([...node.entries].map(([name, value]) => [name, string(value)])) : fail();
const object = <T>(build: (read: Read) => T): Decoder<T> => (node) => {
  if (node.kind !== 'object') return fail();
  return build((name, decoder, ...fallback) => {
    const value = node.entries.get(name);
    if (value !== undefined) return decoder(value);
    return fallback.length ? fallback[0] : fail();
  });
};

const person = object<PackPerson>((read) => ({ name: read('name', string), alsoKnownAs: read('alsoKnownAs', list(string), []) }));
const work = object<PackWork>((read) => ({
  title: read('title', string), tune: read('tune', nullable(string), null), meter: read('meter', nullable(string), null),
  scripture: read('scripture', nullable(string), null), topics: read('topics', list(string), []),
  writer: read('writer', nullable(person), null), composer: read('composer', nullable(person), null),
}));
const song = object<PackSong>((read) => ({
  id: read('id', string), work: read('work', work), title: read('title', string), firstLine: read('firstLine', string),
  verses: read('verses', list(list(string))), chorus: read('chorus', nullable(list(string)), null),
  chorusAfterEachVerse: read('chorusAfterEachVerse', boolean, false), solfa: read('solfa', nullable(string), null),
  source: read('source', string), proofread: read('proofread', int, 0), rights: read('rights', nullable(string), null),
  status: read('status', string, 'active'), key: read('key', nullable(string), null),
  chords: read('chords', nullable(list(list(string))), null),
  chorusChords: read('chorusChords', nullable(list(string)), null),
}));
const entry = object<PackEntry>((read) => ({ number: read('number', int), songId: read('songId', string) }));
const book = object<PackBook>((read) => ({
  id: read('id', string), title: read('title', string), edition: read('edition', nullable(string), null),
  rightsStatus: read('rightsStatus', string), entries: read('entries', list(entry), []),
}));
const pack = object<HymnPack>((read) => ({
  dataVersion: read('dataVersion', int), contentHash: read('contentHash', nullable(string), null),
  packMode: read('packMode', nullable(string), null), normalization: read('normalization', stringMap, {}),
  books: read('books', list(book), []), songs: read('songs', list(song), []),
}));
export function parsePack(json: string): HymnPack | null {
  try { return pack(parseKotlinJson(json)); } catch { return null; }
}

// Android HymnRepository.INDEX_FORMAT: bump it when the derived search rows change.
export const INDEX_FORMAT = 2;
export const indexKey = (contentHash: string): string => `${contentHash}:${INDEX_FORMAT}`;

export function searchPeopleText(value: PackSong): string {
  return [value.work.writer, value.work.composer].flatMap((who) => who ? [who.name, ...who.alsoKnownAs] : []).join(' ');
}
export function searchBodyText(value: PackSong): string {
  return [value.title, value.firstLine, ...value.verses.flat().map((line) => strip(line)),
    ...(value.chorus ?? []).map((line) => strip(line)), searchPeopleText(value)].join('\n');
}
export function searchDocument(summary: HymnSummary, value: PackSong, variants: Record<string, string>): SearchDocument {
  return { summary, title: normalize(value.title, variants), first: normalize(value.firstLine, variants),
    writer: normalize(searchPeopleText(value), variants), body: normalize(searchBodyText(value), variants) };
}

const keyOf = (bookId: string, number: number): string => JSON.stringify([bookId, number]);

// Only active songs are imported. Android's validator refuses a repeated number; storage keys on it,
// so a pack that repeats one is refused here (null) instead of silently losing a hymn.
export function deriveCorpus(value: HymnPack): CorpusRows | null {
  const byId = new Map(value.songs.map((item) => [item.id, item]));
  const songs = new Map<string, PackSong>();
  const seen = new Set<string>();
  const rows: CorpusRows = { books: [], songs: [], entries: [], search: [] };
  for (let position = 0; position < value.books.length; position++) {
    const source = value.books[position];
    const order: number[] = [];
    for (const { number, songId } of source.entries) {
      const found = byId.get(songId);
      if (!found || found.status !== 'active') continue;
      const key = keyOf(source.id, number);
      if (seen.has(key)) return null;
      seen.add(key);
      order.push(number);
      songs.set(found.id, found);
      const summary = { id: found.id, bookId: source.id, number, title: found.title, firstLine: found.firstLine };
      const { title, first, writer, body } = searchDocument(summary, found, value.normalization);
      rows.entries.push({ bookId: source.id, number, songId });
      rows.search.push({ bookId: source.id, number, title, first, writer, body });
    }
    rows.books.push({ id: source.id, title: source.title, edition: source.edition, rightsStatus: source.rightsStatus,
      hymnCount: order.length, position, order });
  }
  rows.songs = [...songs.values()];
  return rows;
}

// Rows in any storage order back to books and search records in pack order. `rebuild` is the
// pack's normalization when the stored search rows come from an older index format.
export function assembleCorpus(rows: CorpusRows, rebuild: Record<string, string> | null = null):
  { books: BookInfo[]; records: SearchRecord[] } {
  const songs = new Map(rows.songs.map((item) => [item.id, item]));
  const entries = new Map(rows.entries.map((item) => [keyOf(item.bookId, item.number), item.songId]));
  const search = new Map(rows.search.map((item) => [keyOf(item.bookId, item.number), item]));
  const books: BookInfo[] = [];
  const records: SearchRecord[] = [];
  for (const { position: _, order, ...info } of [...rows.books].sort((a, b) => a.position - b.position)) {
    books.push(info);
    for (const number of order) {
      const key = keyOf(info.id, number);
      const found = songs.get(entries.get(key) ?? '');
      const row = search.get(key);
      if (!found || !row) throw new Error('stored hymn data is incomplete');
      const summary = { id: found.id, bookId: info.id, number, title: found.title, firstLine: found.firstLine };
      const index = rebuild ? searchDocument(summary, found, rebuild)
        : { summary, title: row.title, first: row.first, writer: row.writer, body: row.body };
      records.push({ index, lines: snippetLines(found.title, found.firstLine, found.verses, found.chorus) });
    }
  }
  return { books, records };
}

// The reader's model, mapped as HymnRepository.toEntry does.
export function toHymnText(value: PackSong): HymnText {
  const { work: source } = value;
  return { id: value.id, workTitle: source.title, tune: source.tune, meter: source.meter, scripture: source.scripture,
    topics: source.topics, writer: source.writer?.name ?? null, composer: source.composer?.name ?? null,
    title: value.title, firstLine: value.firstLine, verses: value.verses, chorus: value.chorus,
    chorusAfterEachVerse: value.chorusAfterEachVerse, solfa: value.solfa, source: value.source,
    proofread: value.proofread, status: value.status, key: value.key, chords: value.chords,
    chorusChords: value.chorusChords };
}
