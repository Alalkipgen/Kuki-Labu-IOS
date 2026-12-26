// Synthetic data; a fresh ephemeral signing key is generated in memory for each run.
import { describe, expect, it, vi } from 'vitest';
import { createHymnUpdateFlow } from '../../src/data/hymnUpdateFlow.ts';
import { importUpdate } from '../../src/data/importer.ts';
vi.mock('../../src/data/importer.ts', () => ({ importUpdate: vi.fn(async () => ({ kind: 'upToDate' })) }));
const enc = (text: string) => new TextEncoder().encode(text);
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const der = (raw: Uint8Array) => {
  const integer = (part: Uint8Array) => { let b = [...part]; while (b.length > 1 && b[0] === 0) b = b.slice(1); if (b[0] & 128) b.unshift(0); return [2, b.length, ...b]; };
  const body = [...integer(raw.subarray(0, 32)), ...integer(raw.subarray(32))]; return new Uint8Array([48, body.length, ...body]);
};
async function fixture() {
  const key = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publicKey = b64(new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey)));
  const hash = 'ab'.repeat(32), file = `hymns-v2-${hash.slice(0, 8)}.klp`;
  const manifest = enc(JSON.stringify({ schema: 1, channel: 'web', packFormat: 2, keyId: 'fixture', dataVersion: 2,
    contentHash: hash, packMode: 'release', songCount: 1, books: [{ id: 'fake', title: 'Synthetic', hymns: 1 }],
    tag: 'data-v2', file, size: 10, sha256: 'cd'.repeat(32), minAppVersionCode: 1 }));
  const signature = enc(b64(der(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key.privateKey, manifest)))));
  const read = vi.fn(async (name: string) => name === 'manifest.json' ? manifest : name === 'manifest.json.sig' ? signature : new Uint8Array(10));
  const trust = { publicKey, keyId: 'fixture', packKey: new Uint8Array(32) };
  const flow = createHymnUpdateFlow({ trust, installed: async () => ({ dataVersion: 0, contentHash: null }), appVersion: 1, db: async () => ({} as IDBDatabase), read });
  return { flow, read, file, manifest, signature, trust };
}
describe('manual hymn update flow', () => {
  it('does not touch the network or database without approved trust', async () => {
    const read = vi.fn(), db = vi.fn();
    const flow = createHymnUpdateFlow({ trust: null, installed: async () => ({ dataVersion: 0, contentHash: null }), appVersion: 1, db, read });
    expect(await flow.check()).toEqual({ kind: 'unavailable' }); expect(await flow.install()).toEqual({ kind: 'unavailable' });
    expect(read).not.toHaveBeenCalled(); expect(db).not.toHaveBeenCalled();
  });
  it('checks a signed manifest before requesting the selected pack and passes verified bytes to the importer', async () => {
    const { flow, read, file, manifest, signature } = await fixture(); vi.mocked(importUpdate).mockClear();
    expect((await flow.check()).kind).toBe('available'); expect(read.mock.calls.map(([name]) => name)).toEqual(['manifest.json', 'manifest.json.sig']);
    expect(await flow.install()).toEqual({ kind: 'upToDate' }); expect(read.mock.calls[2][0]).toBe(file);
    expect(vi.mocked(importUpdate).mock.calls[0][1]).toMatchObject({ manifest, signature, pack: new Uint8Array(10) });
    expect(await flow.install()).toEqual({ kind: 'unavailable' });
  });
  it('does not offer a pack when signature verification fails', async () => {
    const { trust, manifest } = await fixture(); const read = vi.fn(async (name: string) => name === 'manifest.json' ? manifest : enc('invalid'));
    const flow = createHymnUpdateFlow({ trust, installed: async () => ({ dataVersion: 0, contentHash: null }), appVersion: 1, db: async () => ({} as IDBDatabase), read });
    expect((await flow.check()).kind).toBe('notSigned'); expect(await flow.install()).toEqual({ kind: 'unavailable' });
    expect(read).toHaveBeenCalledTimes(2);
  });
  it('a stalled download fails cleanly: no second request meanwhile, and the next check runs', async () => {
    const { trust } = await fixture();
    vi.useFakeTimers();
    const fetch = vi.fn((_path: string, _options: RequestInit) => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetch);
    try {
      const flow = createHymnUpdateFlow({ trust, installed: async () => ({ dataVersion: 0, contentHash: null }), appVersion: 1, db: async () => ({} as IDBDatabase) });
      const first = flow.check();
      await vi.advanceTimersByTimeAsync(0);
      expect(fetch).toHaveBeenCalledTimes(2);
      // Still waiting: a second tap does not start a duplicate download.
      expect(await flow.check()).toEqual({ kind: 'error' });
      expect(fetch).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(30000);
      expect(await first).toEqual({ kind: 'error' });
      expect(fetch.mock.calls.every(([, options]) => options.signal?.aborted)).toBe(true);
      // The stall released the flow, so the next check asks again.
      const again = flow.check();
      await vi.advanceTimersByTimeAsync(0);
      expect(fetch).toHaveBeenCalledTimes(4);
      await vi.advanceTimersByTimeAsync(30000);
      expect(await again).toEqual({ kind: 'error' });
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
  });
});
