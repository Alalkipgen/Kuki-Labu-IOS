// Importer: verify the manifest and pack in Android's order (HymnDataUpdater.download), then
// replace the corpus in one transaction (PackImporter). It reads no network and no user data.
import { webPackProblem } from '../domain/hymnDataManifest.ts';
import { assembleCorpus, deriveCorpus, indexKey, parsePack, toHymnText } from '../domain/packContent.ts';
import type { SearchRecord } from '../domain/searchService.ts';
import type { BookInfo, EntryKey, HymnEntry } from '../models/hymn.ts';
import type { CorpusMeta, CorpusRows, EntryRecord, PackSong } from '../models/pack.ts';
import { hymnsSchema, transact } from './db.ts';
import { checkManifest, type ManifestCheck, type ManifestTrust } from './manifest.ts';
import { openPack, PackFormatError } from './packOpen.ts';

export interface ImportTrust extends ManifestTrust { packKey: Uint8Array }
export interface Download { manifest: Uint8Array; signature: Uint8Array; pack: Uint8Array }
export interface Corpus { meta: CorpusMeta; books: BookInfo[]; records: SearchRecord[] }
export type ImportResult = Exclude<ManifestCheck, { kind: 'available' }>
  | { kind: 'refused'; reason: string } | { kind: 'imported'; corpus: Corpus };

const STORES = hymnsSchema.stores.map((store) => store.name);
const refused = (reason: string): ImportResult => ({ kind: 'refused', reason });
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

async function readMeta(db: IDBDatabase): Promise<CorpusMeta | undefined> {
  return (await transact(db, 'meta', 'readonly', (tx) => tx.objectStore('meta').get('current'))).result;
}

// Resolves false, writing nothing, when a newer corpus was committed since the manifest check.
function replaceCorpus(db: IDBDatabase, meta: CorpusMeta, rows: CorpusRows): Promise<boolean> {
  return transact(db, STORES, 'readwrite', (tx) => {
    const outcome = { written: false };
    const current = tx.objectStore('meta').get('current');
    current.onsuccess = () => {
      if (current.result && current.result.dataVersion >= meta.dataVersion) return;
      for (const name of STORES) tx.objectStore(name).clear();
      tx.objectStore('meta').put(meta, 'current');
      for (const row of rows.books) tx.objectStore('books').put(row);
      for (const row of rows.songs) tx.objectStore('songs').put(row);
      for (const row of rows.entries) tx.objectStore('entries').put(row);
      for (const row of rows.search) tx.objectStore('search').put(row);
      outcome.written = true;
    };
    return outcome;
  }).then((outcome) => outcome.written);
}

export async function importUpdate(db: IDBDatabase, download: Download, trust: ImportTrust,
  appVersion: number): Promise<ImportResult> {
  const installed = await readMeta(db);
  const verdict = await checkManifest(download.manifest, download.signature, trust,
    { dataVersion: installed?.dataVersion ?? 0, contentHash: installed?.contentHash ?? null }, appVersion);
  if (verdict.kind !== 'available') return verdict;
  const { manifest } = verdict;
  // Copy once so the bytes that are hashed are the bytes that are opened.
  const sealed = new Uint8Array(download.pack);
  if (sealed.length !== Number(manifest.size)) return refused('the pack has the wrong size');
  if (hex(await crypto.subtle.digest('SHA-256', sealed)) !== manifest.sha256) {
    return refused('pack SHA-256 differs from the manifest');
  }
  let opened;
  try {
    opened = await openPack(sealed, trust.packKey, trust.keyId);
  } catch (error) {
    if (error instanceof PackFormatError) return refused(error.message);
    throw error;
  }
  const { header } = opened;
  const pack = parsePack(opened.json);
  if (!pack) return refused('hymn pack JSON is not readable');
  if (pack.dataVersion !== header.dataVersion || pack.contentHash !== header.contentHash || pack.packMode !== header.packMode) {
    return refused('hymn pack content does not match its header');
  }
  if (header.dataVersion !== manifest.dataVersion || header.contentHash !== manifest.contentHash ||
      header.packMode !== manifest.packMode) {
    return refused('pack header differs from the manifest');
  }
  const problem = webPackProblem(manifest, pack.books.map((book) => [book.id, book.entries.length]),
    pack.books.map((book) => book.rightsStatus), pack.songs.length);
  if (problem) return refused(problem);
  const rows = deriveCorpus(pack);
  if (!rows) return refused('the pack lists a hymn number twice');
  const meta: CorpusMeta = { dataVersion: header.dataVersion, contentHash: header.contentHash, keyId: header.keyId,
    packMode: header.packMode, importedAt: Date.now(), indexKey: indexKey(header.contentHash),
    normalization: pack.normalization };
  if (!(await replaceCorpus(db, meta, rows))) return { kind: 'upToDate' };
  // Built only after commit: the caller swaps its in-memory corpus for this one.
  return { kind: 'imported', corpus: { meta, ...assembleCorpus(rows) } };
}

// Boot loading: books and search records for memory, or null when nothing is installed.
export async function loadCorpus(db: IDBDatabase): Promise<Corpus | null> {
  const requests = await transact(db, STORES, 'readonly', (tx) => ({
    meta: tx.objectStore('meta').get('current'),
    books: tx.objectStore('books').getAll(),
    songs: tx.objectStore('songs').getAll(),
    entries: tx.objectStore('entries').getAll(),
    search: tx.objectStore('search').getAll(),
  }));
  const meta: CorpusMeta | undefined = requests.meta.result;
  if (!meta) return null;
  const rows: CorpusRows = { books: requests.books.result, songs: requests.songs.result,
    entries: requests.entries.result, search: requests.search.result };
  const rebuild = meta.indexKey === indexKey(meta.contentHash) ? null : meta.normalization;
  return { meta, ...assembleCorpus(rows, rebuild) };
}

// One hymn's full text on demand.
export async function loadEntry(db: IDBDatabase, key: EntryKey): Promise<HymnEntry | null> {
  const found = await transact(db, ['entries', 'songs'], 'readonly', (tx) => {
    const result: { song?: IDBRequest<PackSong | undefined> } = {};
    const request: IDBRequest<EntryRecord | undefined> = tx.objectStore('entries').get([key.bookId, key.number]);
    request.onsuccess = () => {
      if (request.result) result.song = tx.objectStore('songs').get(request.result.songId);
    };
    return result;
  });
  const song = found.song?.result;
  return song ? { bookId: key.bookId, number: key.number, text: toHymnText(song) } : null;
}
