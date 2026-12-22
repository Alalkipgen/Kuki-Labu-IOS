// Hymn manifest: unsigned, altered or off-policy manifests are refused. Synthetic values only.
import { describe, expect, it } from 'vitest';
import { checkManifest, derToP1363, verifyManifestSignature } from '../../src/data/manifest.ts';

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const text = (value: string) => new TextEncoder().encode(value);
const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = base64(new Uint8Array(await crypto.subtle.exportKey('spki', keys.publicKey))) + '\n';
const trust = { publicKey, keyId: 'fixture' };
const installed = { dataVersion: 3, contentHash: 'aa'.repeat(32) };
const HASH = 'bc'.repeat(32);
const manifest = {
  schema: 1, channel: 'web', packFormat: 2, keyId: 'fixture', dataVersion: 4, contentHash: HASH, packMode: 'release',
  songCount: 2, books: [{ id: 'aa', title: 'Zzörk', hymns: 2 }], tag: 'data-v4',
  file: `hymns-v4-${HASH.slice(0, 8)}.klp`, size: 100, sha256: 'de'.repeat(32), minAppVersionCode: 10200,
};

function toDer(raw: Uint8Array): number[] {
  const integer = (part: Uint8Array) => {
    let bytes = [...part];
    while (bytes.length > 1 && bytes[0] === 0) bytes = bytes.slice(1);
    if (bytes[0] & 0x80) bytes = [0, ...bytes];
    return [0x02, bytes.length, ...bytes];
  };
  const body = [...integer(raw.subarray(0, 32)), ...integer(raw.subarray(32))];
  return [0x30, body.length, ...body];
}
async function sign(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const raw = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, data);
  return text(base64(new Uint8Array(toDer(new Uint8Array(raw)))) + '\n');
}
async function run(change: object = {}, appVersion = 10200) {
  const data = text(JSON.stringify({ ...manifest, ...change }) + '\n');
  return checkManifest(data, await sign(data), trust, installed, appVersion);
}

describe('accepted', () => {
  it('offers a newer signed pack', async () => {
    await expect(run()).resolves.toMatchObject({ kind: 'available', manifest: { dataVersion: 4, keyId: 'fixture' } });
  });
  it('keeps the installed data for an older, equal or identical pack', async () => {
    const same = { contentHash: installed.contentHash, file: `hymns-v4-${'aa'.repeat(4)}.klp` };
    await expect(run(same)).resolves.toEqual({ kind: 'upToDate' });
    await expect(run({ dataVersion: 3, tag: 'data-v3', file: `hymns-v3-${HASH.slice(0, 8)}.klp` })).resolves.toEqual({ kind: 'upToDate' });
  });
  it('asks for an app update first', async () => {
    await expect(run({}, 10199)).resolves.toMatchObject({ kind: 'needsAppUpdate' });
  });
  it('verifies many signatures, including short r or s values', async () => {
    const data = text('zzörk');
    for (let i = 0; i < 300; i++) expect(await verifyManifestSignature(data, await sign(data), publicKey)).toBe(true);
  });
});

describe('refused', () => {
  it('refuses any change to the signed bytes', async () => {
    const data = text(JSON.stringify(manifest));
    const signature = await sign(data);
    for (const changed of [text(JSON.stringify(manifest) + ' '), data.slice(0, -1), text(JSON.stringify({ ...manifest, size: 101 }))]) {
      await expect(checkManifest(changed, signature, trust, installed, 10200)).resolves.toMatchObject({ kind: 'notSigned' });
    }
  });
  it('refuses a missing, malformed or foreign signature and key', async () => {
    const data = text(JSON.stringify(manifest));
    const good = new TextDecoder().decode(await sign(data)).trim();
    const other = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const otherKey = base64(new Uint8Array(await crypto.subtle.exportKey('spki', other.publicKey)));
    for (const signature of ['', 'AAAA', 'not base64!', good.replace(/=+$/, '') + '*', `${good}${'A'.repeat(1100)}`]) {
      await expect(checkManifest(data, text(signature), trust, installed, 10200)).resolves.toMatchObject({ kind: 'notSigned' });
    }
    for (const key of [otherKey, '', 'AAAA']) {
      await expect(checkManifest(data, text(good), { ...trust, publicKey: key }, installed, 10200))
        .resolves.toMatchObject({ kind: 'notSigned' });
    }
  });
  it('accepts only strict DER', () => {
    const one = [0x02, 0x01, 0x01];
    expect(derToP1363(new Uint8Array([0x30, 6, ...one, ...one]))?.filter((byte) => byte === 1)).toHaveLength(2);
    const long = [0x02, 33, 1, ...new Array(32).fill(1)];
    for (const der of [
      [0x30, 6, ...one, ...one, 0], [0x30, 7, ...one, ...one, 0], [0x31, 6, ...one, ...one], [0x30, 5, ...one, ...one],
      [0x30, 7, 0x02, 2, 0, 1, ...one], [0x30, 6, 0x02, 1, 0x80, ...one], [0x30, 6, 0x02, 0, ...one, 1],
      [0x30, 6, 0x03, 1, 1, ...one], [0x30, long.length + 3, ...long, ...one], [0x30, 0x81, 6, ...one, ...one], [],
    ]) expect(derToP1363(new Uint8Array(der)), der.join()).toBeNull();
  });
  it('refuses signed manifests outside the web policy', async () => {
    for (const change of [{ channel: 'prod' }, { keyId: 'web-1' }, { packMode: 'dev' }, { tag: 'data-v5' },
      { file: 'hymns-v4-00000000.klp' }, { size: 9 * 1024 * 1024 }, { books: [] }, { schema: 2 }]) {
      await expect(run(change), JSON.stringify(change)).resolves.toMatchObject({ kind: 'invalid' });
    }
  });
  it('refuses signed but unreadable or oversize manifests', async () => {
    const broken = text('{"schema":');
    await expect(checkManifest(broken, await sign(broken), trust, installed, 10200))
      .resolves.toEqual({ kind: 'invalid', reason: 'manifest is not readable' });
    const large = text(JSON.stringify(manifest) + ' '.repeat(64 * 1024));
    await expect(checkManifest(large, await sign(large), trust, installed, 10200))
      .resolves.toEqual({ kind: 'invalid', reason: 'manifest is too large' });
  });
});
