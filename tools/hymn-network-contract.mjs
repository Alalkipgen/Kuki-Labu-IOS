// Fail closed unless the complete transport matches this reviewed contract exactly.
export const HYMN_NETWORK_SOURCE = String.raw`/// <reference types="vite/client" />
// Exact reviewed network transport. Policy, signature and pack verification live elsewhere.
export async function readHymnResource(name: string): Promise<Uint8Array> {
  if (typeof name !== 'string') throw new Error('Invalid resource name');
  const manifest = name === 'manifest.json';
  const signature = name === 'manifest.json.sig';
  const pack = /^hymns-v[1-9][0-9]{0,8}-[0-9a-f]{8}\.klp(?![\s\S])/.test(name);
  if (!manifest && !signature && !pack) throw new Error('Invalid resource name');
  if (import.meta.env.PROD && (location.protocol !== 'https:' || location.hostname !== 'kuki-labu.pages.dev' || location.port !== '')) {
    throw new Error('Production origin not allowed');
  }
  const limit = manifest ? 65536 : signature ? 1024 : 8388608;
  const response = await fetch('/pack/' + name, { method: 'GET', mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store' });
  if (!response.ok || !response.body) throw new Error('Resource unavailable');
  const header = response.headers.get('content-length');
  if (header !== null && (!/^[0-9]+$/.test(header) || Number(header) > limit)) throw new Error('Resource too large');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.length;
      if (total > limit) { await reader.cancel(); throw new Error('Resource too large'); }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
  return bytes;
}
`;
