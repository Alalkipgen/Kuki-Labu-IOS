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
  // A stalled connection fails instead of hanging: the headers and then every chunk must arrive
  // within the idle limit, or the request is aborted and the read rejects.
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const idle = <T>(step: Promise<T>): Promise<T> => new Promise<T>((resolve, reject) => {
    clearTimeout(timer);
    timer = setTimeout(() => { abort.abort(); reject(new Error('Resource stalled')); }, 30000);
    step.then(resolve, reject);
  });
  try {
    const response = await idle(fetch('/pack/' + name, { method: 'GET', mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: abort.signal }));
    if (!response.ok || !response.body) throw new Error('Resource unavailable');
    const header = response.headers.get('content-length');
    if (header !== null && (!/^[0-9]+$/.test(header) || Number(header) > limit)) throw new Error('Resource too large');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const part = await idle(reader.read());
        if (part.done) break;
        total += part.value.length;
        if (total > limit) throw new Error('Resource too large');
        chunks.push(part.value);
      }
    } catch (error) {
      // Cancelling settles a read still pending after a stall, so the lock can be released.
      await reader.cancel().catch(() => {});
      throw error;
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(total);
    let at = 0;
    for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
    return bytes;
  } finally { clearTimeout(timer); }
}
`;
