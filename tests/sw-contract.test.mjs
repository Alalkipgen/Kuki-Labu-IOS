import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkServiceWorker } from '../tools/sw-contract.mjs';

const worker = (fetchRule, shell = "['/', '/index.html', '/assets/app.js']") => `
  self.addEventListener('install', (event) => event.waitUntil(caches.open('shell-1').then((c) => c.addAll(${shell}))));
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
  self.addEventListener('fetch', (event) => { ${fetchRule} });
`;
const sameOrigin = "const url = new URL(event.request.url); if (url.origin !== self.location.origin) return;";
const good = `${sameOrigin} if (url.pathname.startsWith('/pack/')) return;
  event.respondWith(caches.match(event.request).then((hit) => hit ?? fetch(event.request)));`;
const cacheAll = `event.respondWith(fetch(event.request).then((response) =>
  caches.open('runtime').then((c) => c.put(event.request, response.clone()).then(() => response))));`;

test('a shell worker that skips /pack/ and other origins passes', async () => {
  assert.deepEqual(await checkServiceWorker(worker(good)), []);
});
test('caching a pack response fails, also when not awaited', async () => {
  const unawaited = `${sameOrigin} event.respondWith(fetch(event.request).then((response) => {
    caches.open('runtime').then((c) => c.put(event.request, response.clone())); return response; }));`;
  assert.ok((await checkServiceWorker(worker(`${sameOrigin} ${cacheAll}`))).includes('caches a /pack/ response'));
  assert.ok((await checkServiceWorker(worker(unawaited))).includes('caches a /pack/ response'));
  assert.ok((await checkServiceWorker(worker(good, "['/index.html', '/pack/manifest.json']")))
    .includes('caches a /pack/ response'));
});
test('handling or caching another origin fails', async () => {
  const problems = await checkServiceWorker(worker(cacheAll));
  for (const problem of ['answers a request for another origin', 'caches another origin', 'fetches another origin']) {
    assert.ok(problems.includes(problem), problem);
  }
});
test('dropping the chosen font on update fails', async () => {
  const dropAll = `self.addEventListener('activate', (event) => event.waitUntil(
    caches.keys().then((names) => Promise.all(names.map((name) => caches.delete(name))))));`;
  assert.ok((await checkServiceWorker(worker(good) + dropAll)).includes('drops the font cache on update'));
});
test('a worker that precaches nothing, throws or is an ES module fails', async () => {
  assert.ok((await checkServiceWorker(worker(good, '[]'))).includes('install does not precache index.html'));
  assert.match((await checkServiceWorker("throw new Error('boom')"))[0], /threw: boom/);
  assert.match((await checkServiceWorker("import x from './a.js'"))[0], /threw/);
});
