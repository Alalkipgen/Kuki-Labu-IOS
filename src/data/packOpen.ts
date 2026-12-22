// Sealed pack: opens Android's KLP2 format (data/pack/PackCipher.kt, tool/PackSeal.java).
// Opening is not authenticity: only the signed manifest says whether a pack is genuine.
import { Gunzip } from 'fflate';
import { parseKotlinLong } from '../domain/kotlinInteger.ts';
import { parseKotlinJson, type KotlinJson } from '../domain/kotlinJson.ts';

export interface SealedPackHeader { format: number; keyId: string; dataVersion: number; contentHash: string; packMode: string }
export class PackFormatError extends Error {}
export const MAX_PLAIN_BYTES = 32 * 1024 * 1024;
const MAGIC = 'KLP2';
const NONCE_BYTES = 12, TAG_BYTES = 16, MAX_HEADER_BYTES = 4096;

function prefixLength(sealed: Uint8Array): number {
  if (sealed.length < 6 || [...MAGIC].some((char, i) => sealed[i] !== char.charCodeAt(0))) {
    throw new PackFormatError('not a format 2 hymn pack');
  }
  const length = (sealed[4] << 8) | sealed[5];
  if (length < 2 || length > MAX_HEADER_BYTES || sealed.length < 6 + length + NONCE_BYTES + TAG_BYTES) {
    throw new PackFormatError('truncated or malformed hymn pack');
  }
  return 6 + length;
}
const decodeText = (bytes: Uint8Array) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);

function parseHeader(bytes: Uint8Array): SealedPackHeader {
  let value: KotlinJson;
  try { value = parseKotlinJson(decodeText(bytes)); } catch { throw new PackFormatError('unreadable hymn pack header'); }
  if (value.kind !== 'object') throw new PackFormatError('unreadable hymn pack header');
  const fields = new Map(value.occurrences);
  const text = (name: string): string => {
    const node = fields.get(name);
    if (node?.kind !== 'primitive' || !node.quoted) throw new PackFormatError('unreadable hymn pack header');
    return node.text;
  };
  const int = (name: string): number => {
    const node = fields.get(name);
    const number = node?.kind === 'primitive' ? parseKotlinLong(node.text) : null;
    if (number === null || number < -2147483648n || number > 2147483647n) throw new PackFormatError('unreadable hymn pack header');
    return Number(number);
  };
  const header = { format: int('format'), keyId: text('keyId'), dataVersion: int('dataVersion'),
    contentHash: text('contentHash'), packMode: text('packMode') };
  if (header.format !== 2 || header.dataVersion < 1 || !/^[0-9a-f]{64}$/.test(header.contentHash)) {
    throw new PackFormatError('unsupported hymn pack header');
  }
  return header;
}

// fflate does not check the gzip trailer; Android's GZIPInputStream does, so this path must.
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function trailerMatches(gz: Uint8Array, crc: number, size: number): boolean {
  if (gz.length < 18) return false;
  const view = new DataView(gz.buffer, gz.byteOffset + gz.length - 8, 8);
  return view.getUint32(0, true) === crc && view.getUint32(4, true) === size >>> 0;
}

// Bounded gunzip: the native stream where it exists, fflate below iOS 16.4 (W-15).
async function gunzip(gz: Uint8Array<ArrayBuffer>, max: number, native: typeof DecompressionStream | null): Promise<string> {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  const keep = (chunk: Uint8Array) => {
    total += chunk.length;
    if (total > max) throw new PackFormatError('hymn pack is too large');
    chunks.push(new Uint8Array(chunk));
  };
  try {
    if (native) {
      const reader = new Blob([gz]).stream().pipeThrough(new native('gzip')).getReader();
      try {
        for (let next = await reader.read(); !next.done; next = await reader.read()) keep(next.value);
      } finally {
        reader.cancel().catch(() => {});
      }
    } else {
      // Small input slices bound how much one push can expand before the size check.
      let crc = 0xffffffff;
      const inflater = new Gunzip((chunk) => {
        keep(chunk);
        for (const byte of chunk) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
      });
      let at = 0;
      do { inflater.push(gz.subarray(at, at + 4096), at + 4096 >= gz.length); at += 4096; } while (at < gz.length);
      if (!trailerMatches(gz, (crc ^ 0xffffffff) >>> 0, total)) throw new PackFormatError('hymn pack content is not readable');
    }
  } catch (error) {
    if (error instanceof PackFormatError) throw error;
    throw new PackFormatError('hymn pack content is not readable');
  }
  return decodeText(new Uint8Array(await new Blob(chunks).arrayBuffer()));
}

export interface OpenOptions { decompression?: typeof DecompressionStream | null; maxPlainBytes?: number }

export async function openPack(sealed: Uint8Array, key: Uint8Array, keyId: string,
  options: OpenOptions = {}): Promise<{ header: SealedPackHeader; json: string }> {
  const bytes = new Uint8Array(sealed);
  const prefix = prefixLength(bytes);
  const header = parseHeader(bytes.subarray(6, prefix));
  if (header.keyId !== keyId) throw new PackFormatError(`hymn pack sealed for key ${header.keyId}, this app reads ${keyId}`);
  if (key.length !== 32) throw new PackFormatError('a pack key is 32 bytes');
  const secret = await crypto.subtle.importKey('raw', new Uint8Array(key), 'AES-GCM', false, ['decrypt']);
  let gz: Uint8Array<ArrayBuffer>;
  try {
    gz = new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(prefix, prefix + NONCE_BYTES), additionalData: bytes.subarray(0, prefix), tagLength: 128 },
      secret, bytes.subarray(prefix + NONCE_BYTES)));
  } catch {
    throw new PackFormatError('hymn pack failed its integrity check');
  }
  const native = options.decompression === undefined
    ? (typeof DecompressionStream === 'function' ? DecompressionStream : null) : options.decompression;
  const max = Math.min(options.maxPlainBytes ?? MAX_PLAIN_BYTES, MAX_PLAIN_BYTES);
  return { header, json: await gunzip(gz, max, native) };
}
