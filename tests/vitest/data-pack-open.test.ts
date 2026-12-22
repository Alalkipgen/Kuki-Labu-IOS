// Sealed pack: the opener refuses every altered, mismatched or oversize pack. Synthetic data only.
import { describe, expect, it } from 'vitest';
import { openPack, PackFormatError, type OpenOptions } from '../../src/data/packOpen.ts';

const HASH = 'cd'.repeat(32);
const header = { format: 2, keyId: 'fixture', dataVersion: 4, contentHash: HASH, packMode: 'release' };
const json = JSON.stringify({ words: ['zzörk', 'plim — 𝄞'], filler: 'qa '.repeat(5000) });
const key = crypto.getRandomValues(new Uint8Array(32));
const paths: [string, OpenOptions][] = [['native gzip', {}], ['fflate', { decompression: null }]];

async function gzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function sealBytes(content: Uint8Array<ArrayBuffer>, head: string = JSON.stringify(header)): Promise<Uint8Array> {
  const text = new TextEncoder().encode(head);
  const prefix = new Uint8Array([...new TextEncoder().encode('KLP2'), text.length >> 8, text.length & 255, ...text]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const secret = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: prefix }, secret, content);
  return new Uint8Array([...prefix, ...nonce, ...new Uint8Array(body)]);
}
const pack = async (head?: string) => sealBytes(await gzip(new TextEncoder().encode(json)), head);
const refuses = (work: Promise<unknown>, reason: string) => expect(work).rejects.toThrow(reason);

describe('open', () => {
  it.each(paths)('returns the header and exact JSON (%s)', async (_, options) => {
    await expect(openPack(await pack(), key, 'fixture', options)).resolves.toEqual({ header, json });
  });
  it('ignores unknown header fields', async () => {
    const sealed = await pack(JSON.stringify({ ...header, extra: true }));
    await expect(openPack(sealed, key, 'fixture')).resolves.toMatchObject({ header });
  });
});

describe('refusals', () => {
  it('refuses other formats and truncated packs', async () => {
    const good = await pack();
    const magic = good.slice(); magic[3] = 0x31;
    await refuses(openPack(magic, key, 'fixture'), 'not a format 2');
    await refuses(openPack(good.subarray(0, 5), key, 'fixture'), 'not a format 2');
    for (const length of [0, 1, 4097, 0xffff]) {
      const changed = good.slice(); changed[4] = length >> 8; changed[5] = length & 255;
      await refuses(openPack(changed, key, 'fixture'), 'truncated or malformed');
    }
    const headerLength = (good[4] << 8) | good[5];
    await refuses(openPack(good.subarray(0, 6 + headerLength + 27), key, 'fixture'), 'truncated or malformed');
  });
  it('refuses a change to the header, nonce, ciphertext or tag', async () => {
    const good = await pack();
    const prefix = 6 + ((good[4] << 8) | good[5]);
    const version = new TextDecoder().decode(good.subarray(0, prefix)).indexOf('"dataVersion":4') + 14;
    const changed = good.slice(); changed[version] = '5'.charCodeAt(0);
    await refuses(openPack(changed, key, 'fixture'), 'integrity');
    for (const at of [prefix, prefix + 12, good.length - 1]) {
      const flipped = good.slice(); flipped[at] ^= 1;
      await refuses(openPack(flipped, key, 'fixture'), 'integrity');
    }
    await refuses(openPack(good.subarray(0, good.length - 1), key, 'fixture'), 'integrity');
  });
  it('refuses a wrong key, key length or key id', async () => {
    const good = await pack();
    await refuses(openPack(good, crypto.getRandomValues(new Uint8Array(32)), 'fixture'), 'integrity');
    await refuses(openPack(good, key.subarray(0, 16), 'fixture'), '32 bytes');
    await refuses(openPack(good, key, 'web-1'), 'sealed for key fixture');
  });
  it('refuses unsupported or unreadable headers even when authentic', async () => {
    for (const change of [{ format: 1 }, { dataVersion: 0 }, { dataVersion: 2 ** 31 }, { contentHash: 'CD'.repeat(32) },
      { contentHash: undefined }, { keyId: 7 }, { packMode: undefined }]) {
      await expect(openPack(await pack(JSON.stringify({ ...header, ...change })), key, 'fixture')).rejects.toThrow(PackFormatError);
    }
    await refuses(openPack(await pack('[1]'), key, 'fixture'), 'unreadable hymn pack header');
  });
  it.each(paths)('refuses content that is not complete gzip (%s)', async (_, options) => {
    const gz = await gzip(new TextEncoder().encode(json));
    const badCrc = gz.slice(); badCrc[gz.length - 8] ^= 1;
    const badSize = gz.slice(); badSize[gz.length - 1] ^= 1;
    const broken = [new TextEncoder().encode(json), new Uint8Array(0), badCrc, badSize,
      ...[1, 4, 8, 12, gz.length >> 1].map((cut) => gz.slice(0, gz.length - cut))];
    for (const [index, content] of broken.entries()) {
      const work = openPack(await sealBytes(content), key, 'fixture', options);
      await work.then(() => { throw new Error(`case ${index} opened`); },
        (error: Error) => expect(error.message).toContain('not readable'));
    }
  });
  it.each(paths)('refuses oversize plaintext (%s)', async (_, options) => {
    const size = new TextEncoder().encode(json).length;
    await refuses(openPack(await pack(), key, 'fixture', { ...options, maxPlainBytes: size - 1 }), 'too large');
    await expect(openPack(await pack(), key, 'fixture', { ...options, maxPlainBytes: size })).resolves.toBeTruthy();
  });
});
