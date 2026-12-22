// Hymn manifest: signature over the exact bytes first, then the web policy
// (Android ManifestSignature.kt and HymnDataUpdater.check). Callers never import unsigned data.
import { check, MAX_MANIFEST_BYTES, MAX_SIGNATURE_BYTES, parse, webProblem, type Verdict } from '../domain/hymnDataManifest.ts';

export interface ManifestTrust { publicKey: string; keyId: string }
export interface InstalledData { dataVersion: number; contentHash: string | null }
export type ManifestCheck = { kind: 'notSigned'; reason: string } | Verdict;

function decodeBase64(text: string): Uint8Array<ArrayBuffer> | null {
  const value = text.replace(/[\t\n\u000b\f\r \u001c-\u001f]/g, '');
  if (!value || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return null;
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

// PackSeal.java signs in DER; WebCrypto verifies the fixed r‖s form. Only strict DER is accepted.
export function derToP1363(der: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (der.length < 8 || der.length > 72 || der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  const out = new Uint8Array(64);
  let at = 2;
  for (const offset of [0, 32]) {
    const length = der[at + 1];
    let start = at + 2;
    const end = start + length;
    if (der[at] !== 0x02 || !length || end > der.length || der[start] & 0x80) return null;
    if (der[start] === 0 && length > 1) {
      if (!(der[start + 1] & 0x80)) return null;
      start++;
    }
    if (end - start > 32) return null;
    out.set(der.subarray(start, end), offset + 32 - (end - start));
    at = end;
  }
  return at === der.length ? out : null;
}

export async function verifyManifestSignature(data: Uint8Array, signatureFile: Uint8Array, publicKey: string): Promise<boolean> {
  const der = decodeBase64(new TextDecoder().decode(signatureFile));
  const signature = der && derToP1363(der);
  const spki = decodeBase64(publicKey);
  if (!signature || !spki) return false;
  try {
    const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, new Uint8Array(data));
  } catch {
    return false;
  }
}

export async function checkManifest(bytes: Uint8Array, signatureFile: Uint8Array, trust: ManifestTrust,
  installed: InstalledData, appVersion: number): Promise<ManifestCheck> {
  if (bytes.length > MAX_MANIFEST_BYTES) return { kind: 'invalid', reason: 'manifest is too large' };
  // Copy once so the bytes that were verified are the bytes that are parsed.
  const data = new Uint8Array(bytes);
  if (signatureFile.length > MAX_SIGNATURE_BYTES || !(await verifyManifestSignature(data, signatureFile, trust.publicKey))) {
    return { kind: 'notSigned', reason: 'manifest signature does not verify' };
  }
  const manifest = parse(new TextDecoder('utf-8', { ignoreBOM: true }).decode(data));
  if (!manifest) return { kind: 'invalid', reason: 'manifest is not readable' };
  const reason = webProblem(manifest, trust.keyId);
  if (reason) return { kind: 'invalid', reason };
  return check(manifest, 'web', trust.keyId, installed.dataVersion, installed.contentHash, appVersion);
}
