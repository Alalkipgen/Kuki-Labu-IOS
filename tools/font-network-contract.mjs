// Fail closed unless the complete font transport matches this reviewed contract exactly (W-127).
export const FONT_FILES_PATH = 'src/data/fontFiles.ts';
export const FONT_NETWORK_SOURCE = String.raw`// Exact reviewed font transport: the chosen font's same-origin /fonts/*.woff2 files, kept in
// their own cache so a chosen font works offline. The service worker stays shell-only.
export const FONT_CACHE = 'fonts-v1';
export async function readFontFile(name: string): Promise<ArrayBuffer> {
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{0,40}_(?:regular|medium|semibold|bold)\.woff2(?![\s\S])/.test(name)) {
    throw new Error('Invalid font name');
  }
  const path = '/fonts/' + name;
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(path);
  if (hit) return hit.arrayBuffer();
  const response = await fetch(path, { method: 'GET', mode: 'same-origin', credentials: 'omit', redirect: 'error' });
  if (!response.ok) throw new Error('Font unavailable');
  const bytes = await response.arrayBuffer();
  // A missing file answers with the app's page, so only a WOFF2 file is accepted and kept.
  const magic = String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength)));
  if (bytes.byteLength > 1048576 || magic !== 'wOF2') throw new Error('Not a font file');
  await cache.put(path, new Response(bytes, { headers: { 'Content-Type': 'font/woff2' } }));
  return bytes;
}
`;
