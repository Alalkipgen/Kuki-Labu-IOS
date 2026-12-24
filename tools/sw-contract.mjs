#!/usr/bin/env node
// Service-worker contract, run on the built classic script (iOS 15.4 has no module workers):
// it precaches the app shell, never caches /pack/*, leaves other origins alone, and keeps the
// on-demand font cache across updates.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ORIGIN = 'https://kuki-labu.pages.dev';
const urlOf = (input) => new URL(typeof input === 'string' || input instanceof URL ? input : input.url, ORIGIN);
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((done) => setImmediate(done)); };

function workerScope(listeners, stored, fetched) {
  const fetchFake = async (input) => { fetched.push(urlOf(input).href); return new Response('ok'); };
  class WorkerRequest extends Request {
    constructor(input, init) { super(input instanceof Request ? input : urlOf(input), init); }
  }
  const cache = (name) => {
    if (!stored.has(name)) stored.set(name, new Map());
    const entries = stored.get(name);
    const put = async (key, response) => { entries.set(urlOf(key).href, response); };
    const add = async (key) => put(key, await fetchFake(key));
    return {
      put, add,
      addAll: async (keys) => { for (const key of keys) await add(key); },
      match: async (key) => entries.get(urlOf(key).href)?.clone(),
      delete: async (key) => entries.delete(urlOf(key).href),
      keys: async () => [...entries.keys()].map((url) => new WorkerRequest(url)),
    };
  };
  const caches = {
    open: async (name) => cache(name),
    match: async (key) => {
      for (const name of stored.keys()) { const hit = await cache(name).match(key); if (hit) return hit; }
      return undefined;
    },
    has: async (name) => stored.has(name),
    delete: async (name) => stored.delete(name),
    keys: async () => [...stored.keys()],
  };
  const scope = { caches, fetch: fetchFake, Request: WorkerRequest, Response, Headers, URL, console, setTimeout,
    location: new URL('/sw.js', ORIGIN), registration: { scope: `${ORIGIN}/` },
    clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting: async () => {},
    addEventListener: (type, handler) => { (listeners[type] ??= []).push(handler); } };
  scope.self = scope;
  return vm.createContext(scope);
}

export async function checkServiceWorker(code) {
  const listeners = {};
  // A font the reader chose earlier, cached by the app: an update must not drop it.
  const chosenFont = `${ORIGIN}/fonts/lora_regular.woff2`;
  const stored = new Map([['fonts-v1', new Map([[chosenFont, new Response('wOF2')]])]]);
  const fetched = [];
  const problems = new Set();
  let scope;
  async function dispatch(type, request) {
    const waits = [];
    let responded = false;
    const event = { type, request, waitUntil: (work) => waits.push(work),
      respondWith: (work) => { responded = true; waits.push(work); } };
    for (const handler of [...(listeners[type] ?? []), scope[`on${type}`]].filter(Boolean)) handler(event);
    await Promise.all(waits);
    await settle();
    return responded;
  }
  const get = (path, mode = 'cors') => ({ url: new URL(path, ORIGIN).href, method: 'GET', mode,
    destination: mode === 'navigate' ? 'document' : '', headers: new Headers(), clone() { return this; } });
  try {
    scope = workerScope(listeners, stored, fetched);
    vm.runInContext(code, scope, { filename: 'sw.js' });
    await dispatch('install');
    const precached = [...stored.values()].flatMap((entries) => [...entries.keys()]);
    if (!precached.some((url) => ['/', '/index.html'].includes(new URL(url).pathname))) {
      problems.add('install does not precache index.html');
    }
    await dispatch('activate');
    if (!stored.get('fonts-v1')?.has(chosenFont)) problems.add('drops the font cache on update');
    for (let pass = 0; pass < 2; pass++) {
      await dispatch('fetch', get('/', 'navigate'));
      for (const path of ['/pack/manifest.json', '/pack/manifest.json.sig', '/pack/hymns-v1-00000000.klp']) {
        await dispatch('fetch', get(path));
      }
      for (const url of ['https://example.org/app.js', 'https://fonts.example.net/inter.woff2']) {
        if (await dispatch('fetch', get(url))) problems.add('answers a request for another origin');
      }
    }
  } catch (error) {
    problems.add(`the worker threw: ${error.message}`);
  }
  for (const url of [...stored.values()].flatMap((entries) => [...entries.keys()]).map((href) => new URL(href))) {
    if (url.pathname.includes('/pack/')) problems.add('caches a /pack/ response');
    if (url.origin !== ORIGIN) problems.add('caches another origin');
  }
  if (fetched.some((href) => new URL(href).origin !== ORIGIN)) problems.add('fetches another origin');
  return [...problems];
}

async function main(file) {
  const problems = await checkServiceWorker(readFileSync(file, 'utf8'));
  for (const problem of problems) console.error(`FAIL: ${file} — ${problem}`);
  console.log(`Service-worker contract: ${problems.length} finding(s).`);
  process.exitCode = problems.length ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv[2] ?? 'dist/sw.js').catch((error) => { console.error(`Service-worker contract failed: ${error.message}`); process.exitCode = 1; });
}
