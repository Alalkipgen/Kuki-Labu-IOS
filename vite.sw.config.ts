// Service-worker build: one classic script, told which built files make up the app shell.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const dist = fileURLToPath(new URL('./dist/', import.meta.url));
// An allow list: the document, what Add to Home Screen needs, and the hashed assets. Hymn data is
// never listed.
const install = ['manifest.webmanifest', 'icons/icon-512.png'];
const assets = readdirSync(join(dist, 'assets'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(dist.length).replaceAll('\\', '/'))
  .sort();
const files = ['index.html', ...install, ...assets];
const hash = createHash('sha256');
for (const file of files) hash.update(file).update('\0').update(readFileSync(join(dist, file)));
// "/", not "/index.html": the host redirects the latter, and a redirected page cannot be served
// to a navigation.
const shell = ['/', ...[...install, ...assets].map((file) => `/${file}`)];

export default defineConfig({
  publicDir: false,
  define: {
    __BUILD_ID__: JSON.stringify(hash.digest('hex').slice(0, 16)),
    __SHELL_FILES__: JSON.stringify(shell),
  },
  build: {
    target: 'safari15.4',
    emptyOutDir: false,
    lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'shellWorker', fileName: () => 'sw.js' },
  },
});
