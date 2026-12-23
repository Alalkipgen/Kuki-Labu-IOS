// Importer: only a signed, matching pack replaces the corpus, atomically. Synthetic data only.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hymnsSchema, openDatabase, transact } from '../../src/data/db.ts';
import { createHymnUpdateFlow } from '../../src/data/hymnUpdateFlow.ts';
import { importUpdate, loadCorpus, loadEntry, type Download } from '../../src/data/importer.ts';
import { search } from '../../src/domain/searchService.ts';

const encode = (value: string) => new TextEncoder().encode(value);
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const hex = async (bytes: Uint8Array<ArrayBuffer>) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
const signer = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const packKey = crypto.getRandomValues(new Uint8Array(32));
const trust = { publicKey: base64(new Uint8Array(await crypto.subtle.exportKey('spki', signer.publicKey))), keyId: 'fixture', packKey };

const song = (id: string, title: string, change: object = {}) => ({ id, work: { title }, title, firstLine: `${title} plim`,
  verses: [[`${title} plim`, 'vorn qasta (2)']], source: 'synthetic', ...change });
const corpus = (version: number) => ({
  dataVersion: version, contentHash: String(version % 10).repeat(64), packMode: 'release', normalization: { ö: 'o' },
  books: [
    { id: 'zz', title: 'Zzörk', rightsStatus: 'owner-decision',
      entries: [{ number: 2, songId: 'b' }, { number: 1, songId: 'a' }, { number: 3, songId: 'off' }, { number: 4, songId: 'gone' }] },
    { id: 'aa', title: 'Aavo', rightsStatus: 'public-domain', entries: [{ number: 1, songId: 'a' }] },
  ],
  songs: [
    song('a', `Mivra${version}`, { work: { title: 'Mivra', writer: { name: 'Quorin', alsoKnownAs: ['Tessaly'] } } }),
    song('b', `Dolka${version}`, { chorus: ['hesta runo'] }),
    song('off', 'Nirsa', { status: 'draft' }),
  ],
});
type Pack = ReturnType<typeof corpus>;

async function seal(json: string, header: object): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([encode(json)]).stream().pipeThrough(new CompressionStream('gzip'));
  const text = encode(JSON.stringify(header));
  const prefix = new Uint8Array([...encode('KLP2'), text.length >> 8, text.length & 255, ...text]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const secret = await crypto.subtle.importKey('raw', packKey, 'AES-GCM', false, ['encrypt']);
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: prefix }, secret,
    await new Response(stream).arrayBuffer());
  return new Uint8Array([...prefix, ...nonce, ...new Uint8Array(body)]);
}
async function sign(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer.privateKey, data));
  const integer = (part: Uint8Array) => {
    let bytes = [...part];
    while (bytes.length > 1 && bytes[0] === 0) bytes = bytes.slice(1);
    return bytes[0] & 0x80 ? [2, bytes.length + 1, 0, ...bytes] : [2, bytes.length, ...bytes];
  };
  const body = [...integer(raw.subarray(0, 32)), ...integer(raw.subarray(32))];
  return encode(base64(new Uint8Array([0x30, body.length, ...body])));
}
interface Changes { pack?: Partial<Pack> | string; header?: object; manifest?: object }
async function download(version: number, changes: Changes = {}): Promise<Download> {
  const base = corpus(version);
  const content = typeof changes.pack === 'string' ? base : { ...base, ...changes.pack };
  const json = typeof changes.pack === 'string' ? changes.pack : JSON.stringify(content);
  const header = { format: 2, keyId: 'fixture', dataVersion: version, contentHash: base.contentHash, packMode: 'release',
    ...changes.header };
  const pack = await seal(json, header);
  const manifest = encode(JSON.stringify({
    schema: 1, channel: 'web', packFormat: 2, keyId: 'fixture', dataVersion: version, contentHash: base.contentHash,
    packMode: 'release', songCount: content.songs.length,
    books: content.books.map((book) => ({ id: book.id, title: book.title, hymns: book.entries.length })),
    tag: `data-v${version}`, file: `hymns-v${version}-${base.contentHash.slice(0, 8)}.klp`, size: pack.length,
    sha256: await hex(pack), minAppVersionCode: 1, ...changes.manifest,
  }));
  return { manifest, signature: await sign(manifest), pack };
}

const open = () => openDatabase(hymnsSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
async function dump(db: IDBDatabase): Promise<unknown[]> {
  const stores = hymnsSchema.stores.map((store) => store.name);
  const requests = await transact(db, stores, 'readonly', (tx) => stores.map((name) => tx.objectStore(name).getAll()));
  return requests.map((request) => request.result);
}
const load = async (db: IDBDatabase) => (await loadCorpus(db))!;
const keys = (records: Awaited<ReturnType<typeof load>>['records']) =>
  records.map(({ index }) => `${index.summary.bookId}/${index.summary.number}`);
async function installed(version = 4) {
  const db = await open();
  await expect(importUpdate(db, await download(version), trust, 1)).resolves.toMatchObject({ kind: 'imported' });
  return db;
}
afterEach(() => vi.restoreAllMocks());

describe('import', () => {
  it('stores active hymns in pack order and returns what boot loads', async () => {
    const db = await open();
    await expect(loadCorpus(db)).resolves.toBeNull();
    const result = await importUpdate(db, await download(4), trust, 1);
    expect(result.kind).toBe('imported');
    const loaded = await load(db);
    expect(result).toEqual({ kind: 'imported', corpus: loaded });
    expect(loaded.meta).toMatchObject({ dataVersion: 4, contentHash: '4'.repeat(64), keyId: 'fixture',
      packMode: 'release', indexKey: `${'4'.repeat(64)}:2`, normalization: { ö: 'o' } });
    expect(loaded.books.map((book) => [book.id, book.hymnCount])).toEqual([['zz', 2], ['aa', 1]]);
    expect(keys(loaded.records)).toEqual(['zz/2', 'zz/1', 'aa/1']);
  });
  it('indexes lyrics without repeat marks and writer aliases', async () => {
    const { records, meta } = await load(await installed());
    const find = (query: string) => search(records, query, meta.normalization).map((hit) => `${hit.summary.bookId}/${hit.summary.number}`);
    expect(records[1].index).toMatchObject({ title: 'mivra4', writer: 'quorin tessaly' });
    expect(records[0].index.body).toContain('hesta runo');
    expect(records[0].index.body).toContain('vorn qasta hesta runo');
    expect(find('tessaly')).toEqual(['zz/1', 'aa/1']);
    expect(find('dolka')).toEqual(['zz/2']);
  });
  it('gives one hymn its full text on demand', async () => {
    const db = await installed();
    await expect(loadEntry(db, { bookId: 'aa', number: 1 })).resolves.toMatchObject({ bookId: 'aa', number: 1,
      text: { id: 'a', title: 'Mivra4', workTitle: 'Mivra', writer: 'Quorin', composer: null, chorus: null } });
    await expect(loadEntry(db, { bookId: 'zz', number: 3 })).resolves.toBeNull();
  });
  it('rebuilds stale search rows from the stored songs, aliases included', async () => {
    const db = await installed();
    const before = await load(db);
    await transact(db, ['meta', 'search'], 'readwrite', (tx) => {
      tx.objectStore('meta').put({ ...before.meta, indexKey: 'old' }, 'current');
      tx.objectStore('search').put({ bookId: 'aa', number: 1, title: '', first: '', writer: '', body: '' });
    });
    expect((await load(db)).records).toEqual(before.records);
  });
});

describe('updates', () => {
  it('replaces the whole corpus with a newer pack', async () => {
    const db = await installed();
    const next = corpus(5);
    next.books = [next.books[1]];
    await expect(importUpdate(db, await download(5, { pack: { books: next.books } }), trust, 1))
      .resolves.toMatchObject({ kind: 'imported' });
    const loaded = await load(db);
    expect(loaded.meta.dataVersion).toBe(5);
    expect(keys(loaded.records)).toEqual(['aa/1']);
    expect((await dump(db)).map((rows) => (rows as unknown[]).length)).toEqual([1, 1, 1, 1, 1]);
  });
  it.each([3, 4])('keeps the installed data when offered version %i', async (version) => {
    const db = await installed();
    const before = await dump(db);
    await expect(importUpdate(db, await download(version), trust, 1)).resolves.toEqual({ kind: 'upToDate' });
    expect(await dump(db)).toEqual(before);
  });
  it('never goes back when a newer import commits during verification', async () => {
    const db = await open();
    const [older, newer] = [await download(4), await download(5)];
    const decrypt = crypto.subtle.decrypt.bind(crypto.subtle);
    vi.spyOn(crypto.subtle, 'decrypt').mockImplementationOnce(async (...args) => {
      await expect(importUpdate(db, newer, trust, 1)).resolves.toMatchObject({ kind: 'imported' });
      return decrypt(...args);
    });
    await expect(importUpdate(db, older, trust, 1)).resolves.toEqual({ kind: 'upToDate' });
    expect((await load(db)).meta.dataVersion).toBe(5);
  });
});

describe('refusals write nothing', () => {
  const flip = (bytes: Uint8Array) => { const copy = new Uint8Array(bytes); copy[copy.length - 1] ^= 1; return copy; };
  const books = corpus(5).books;
  const cases: [string, () => Promise<Download>, object][] = [
    ['an altered manifest', async () => { const d = await download(5); return { ...d, manifest: flip(d.manifest) }; }, { kind: 'notSigned' }],
    ['a newer app requirement', () => download(5, { manifest: { minAppVersionCode: 2 } }), { kind: 'needsAppUpdate' }],
    ['a short pack', async () => { const d = await download(5); return { ...d, pack: d.pack.subarray(1) }; }, { reason: 'the pack has the wrong size' }],
    ['an altered pack', async () => { const d = await download(5); return { ...d, pack: flip(d.pack) }; }, { reason: 'pack SHA-256 differs from the manifest' }],
    ['a header for another version', () => download(5, { header: { dataVersion: 6 }, pack: { dataVersion: 6 } }), { reason: 'pack header differs from the manifest' }],
    ['content that differs from its header', () => download(5, { pack: { dataVersion: 6 } }), { reason: 'hymn pack content does not match its header' }],
    ['unreadable JSON', () => download(5, { pack: '{"dataVersion":5,"books":[{}]}' }), { reason: 'hymn pack JSON is not readable' }],
    ['counts that differ', () => download(5, { manifest: { songCount: 9 } }), { reason: "the pack's song count differs from its manifest" }],
    ['unsettled rights', () => download(5, { pack: { books: [{ ...books[0], rightsStatus: 'unknown' }, books[1]] } }),
      { reason: 'a web update holds a book whose rights are not settled' }],
    ['a repeated number', () => download(5, { pack: { books: [books[0], { ...books[1], entries: [books[1].entries[0], books[1].entries[0]] }] } }),
      { reason: 'the pack lists a hymn number twice' }],
  ];
  it.each(cases)('refuses %s', async (_, make, expected) => {
    const db = await installed();
    const before = await dump(db);
    await expect(importUpdate(db, await make(), trust, 1)).resolves.toMatchObject(expected);
    expect(await dump(db)).toEqual(before);
  });
  it('refuses the wrong pack key', async () => {
    const db = await installed();
    const result = await importUpdate(db, await download(5), { ...trust, packKey: new Uint8Array(32) }, 1);
    expect(result).toEqual({ kind: 'refused', reason: 'hymn pack failed its integrity check' });
    expect((await load(db)).meta.dataVersion).toBe(4);
  });
  it('keeps the old corpus when a write fails part way', async () => {
    const db = await installed();
    const before = await dump(db);
    const prototype = Object.getPrototypeOf(db.transaction('meta').objectStore('meta')) as IDBObjectStore;
    const put = prototype.put;
    vi.spyOn(prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (this.name === 'search') throw new DOMException('synthetic quota', 'QuotaExceededError');
      return put.apply(this, args);
    });
    await expect(importUpdate(db, await download(5), trust, 1)).rejects.toThrow();
    expect(await dump(db)).toEqual(before);
  });
});

describe('hymn update flow with the real importer', () => {
  it('hands the screens the committed corpus, only after an import', async () => {
    const db = await installed(4);
    const next = await download(5);
    const read = async (name: string) =>
      name === 'manifest.json' ? next.manifest : name === 'manifest.json.sig' ? next.signature : next.pack;
    const reloads: { version: number; titles: string }[] = [];
    const flow = createHymnUpdateFlow({ trust, appVersion: 1, db: async () => db, read,
      installed: async () => (await load(db)).meta,
      onImported: async () => {
        const now = await load(db);
        reloads.push({ version: now.meta.dataVersion, titles: now.records.map(({ index }) => index.summary.title).join() });
      } });
    expect((await flow.check()).kind).toBe('available');
    expect(reloads).toEqual([]);
    expect((await flow.install()).kind).toBe('imported');
    expect(reloads).toHaveLength(1);
    expect(reloads[0].version).toBe(5);
    expect(reloads[0].titles).toContain('Dolka5');
    expect(reloads[0].titles).not.toContain('Dolka4');
    expect((await flow.check()).kind).toBe('upToDate');
    expect(await flow.install()).toEqual({ kind: 'unavailable' });
    expect(reloads).toHaveLength(1);
  });
});
