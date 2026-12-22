// Hymn manifest policy: Android structural rules (W-4).
// Signature and pack verification are separate mandatory gates before import.
import { trimKotlin } from './normalize.ts';
export interface ManifestBook { id: string; title: string; hymns: number }
export interface HymnDataManifest {
  schema: number; channel: string; packFormat: number; keyId: string; dataVersion: number;
  contentHash: string; packMode: string; songCount: number; books: ManifestBook[];
  tag: string; file: string; size: number; sha256: string; minAppVersionCode: number;
  publishedAt: string | null;
}
export const MAX_MANIFEST_BYTES = 64 * 1024, MAX_SIGNATURE_BYTES = 1024, MAX_PACK_BYTES = 8 * 1024 * 1024;
const TAG = /^(?:data-v[1-9][0-9]{0,8}|staging)(?![\s\S])/;
const FILE = /^hymns-v[1-9][0-9]{0,8}-[0-9a-f]{8}\.klp(?![\s\S])/;
const HEX64 = /^[0-9a-f]{64}(?![\s\S])/;
const KEY_ID = /^[a-z0-9][a-z0-9-]{0,31}(?![\s\S])/;
const BOOK_ID = /^[a-z0-9][a-z0-9-]{0,63}(?![\s\S])/;
const SETTLED = new Set(['permission', 'public-domain', 'owner-decision']);
export function problem(m: HymnDataManifest, channel: string, keyId: string): string | null {
  if (m.schema !== 1) return `unknown manifest schema ${m.schema}`;
  if (m.channel !== channel) return `manifest is for the ${m.channel} channel`;
  if (m.packFormat !== 2) return `unknown pack format ${m.packFormat}`;
  if (!KEY_ID.test(m.keyId) || m.keyId !== keyId) return `pack sealed for key ${m.keyId}`;
  if (m.dataVersion < 1) return 'bad data version';
  if (!HEX64.test(m.contentHash) || !HEX64.test(m.sha256)) return 'bad digest';
  if (m.packMode !== 'release' && m.packMode !== 'dev') return 'bad pack mode';
  if (channel === 'prod' && m.packMode !== 'release') return 'a production update must be a release pack';
  if (!TAG.test(m.tag) || (channel === 'staging') !== (m.tag === 'staging')) return 'bad release tag';
  if (channel === 'prod' && m.tag !== `data-v${m.dataVersion}`) return 'release tag does not match the data version';
  if (!FILE.test(m.file) || !m.file.startsWith(`hymns-v${m.dataVersion}-${m.contentHash.slice(0, 8)}`)) return 'bad pack file name';
  if (m.size < 1 || m.size > MAX_PACK_BYTES) return 'bad pack size';
  if (m.songCount < 1 || !m.books.length) return 'the update holds no hymns';
  if (m.books.some((b) => !BOOK_ID.test(b.id) || !trimKotlin(b.title) || b.hymns < 0)) return 'bad book list';
  if (new Set(m.books.map((b) => b.id)).size !== m.books.length) return 'a book is listed twice';
  return null;
}
export type Verdict = { kind: 'invalid'; reason: string } | { kind: 'upToDate' } |
  { kind: 'needsAppUpdate'; manifest: HymnDataManifest } | { kind: 'available'; manifest: HymnDataManifest };
export function check(m: HymnDataManifest, channel: string, keyId: string, installed: number,
  installedHash: string | null, appVersion: number): Verdict {
  const reason = problem(m, channel, keyId);
  if (reason) return { kind: 'invalid', reason };
  if (m.dataVersion <= installed || m.contentHash === installedHash) return { kind: 'upToDate' };
  if (m.minAppVersionCode > appVersion) return { kind: 'needsAppUpdate', manifest: m };
  return { kind: 'available', manifest: m };
}
export function packProblem(m: HymnDataManifest, books: readonly (readonly [string, number])[],
  rights: readonly string[], songCount: number): string | null {
  if (books.length !== m.books.length || books.some(([id], i) => id !== m.books[i].id)) return "the pack's books differ from its manifest";
  if (books.some(([, count], i) => count !== m.books[i].hymns)) return "the pack's hymn counts differ from its manifest";
  if (songCount !== m.songCount) return "the pack's song count differs from its manifest";
  if (m.channel === 'prod' && rights.some((right) => !SETTLED.has(right))) return 'a production update holds a book whose rights are not settled';
  return null;
}

// Hymn manifest policy: relative Android release paths permit parity tests without network access.
export function releasePaths(channel: string): { manifest: string | null; signature: string | null } {
  const base = channel === 'prod' ? '/latest/download' : channel === 'staging' ? '/download/staging' : null;
  return { manifest: base === null ? null : `${base}/manifest.json`,
    signature: base === null ? null : `${base}/manifest.json.sig` };
}
export const packReleasePath = (m: HymnDataManifest): string => `/download/${m.tag}/${m.file}`;

// Hymn manifest web policy: this does not verify signatures or downloaded pack bytes.
// The expected key identifier comes from the trusted build configuration, not the manifest.
export function webProblem(m: HymnDataManifest, expectedKeyId: string): string | null {
  const int32 = (value: number) => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (![m.schema, m.packFormat, m.dataVersion, m.songCount].every(int32) ||
      !Number.isSafeInteger(m.size) || !Number.isSafeInteger(m.minAppVersionCode) || m.minAppVersionCode < 0 ||
      !Array.isArray(m.books) || m.books.some((book) => !book || typeof book.id !== 'string' ||
        typeof book.title !== 'string' || !int32(book.hymns)) ||
      [m.channel, m.keyId, m.contentHash, m.packMode, m.tag, m.file, m.sha256].some((value) => typeof value !== 'string')) {
    return 'bad manifest structure';
  }
  const issue = problem(m, 'web', expectedKeyId);
  if (issue) return issue;
  if (m.packMode !== 'release') return 'a web update must be a release pack';
  if (m.tag !== `data-v${m.dataVersion}`) return 'release tag does not match the data version';
  return null;
}
export function webPackProblem(m: HymnDataManifest, books: readonly (readonly [string, number])[],
  rights: readonly string[], songCount: number): string | null {
  const issue = packProblem(m, books, rights, songCount);
  if (issue) return issue;
  if (rights.length !== books.length || rights.some((right) => !SETTLED.has(right))) return 'a web update holds a book whose rights are not settled';
  return null;
}
