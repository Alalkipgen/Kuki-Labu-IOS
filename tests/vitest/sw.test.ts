// Service worker (docs/ARCHITECTURE.md §9): the shell is precached and served offline; hymn data
// is never stored or answered, however its path is spelled (W-11).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ORIGIN = 'https://kuki-labu.pages.dev';
const SHELL = ['/', '/assets/index-abc.js', '/assets/index-abc.css'];
type Listener = (event: unknown) => void;

let listeners: Record<string, Listener>;
let stored: Map<string, Map<string, unknown>>;
let claimed: boolean;
let skipped: number;
let added: { url: string; cache: string | undefined }[];
let network: ReturnType<typeof vi.fn>;

const absolute = (input: string | { url: string }) =>
  new URL(typeof input === 'string' ? input : input.url, ORIGIN).href;

function cache(name: string) {
  if (!stored.has(name)) stored.set(name, new Map());
  const entries = stored.get(name)!;
  return {
    addAll: async (requests: { url: string; cache?: string }[]) => {
      for (const request of requests) {
        added.push({ url: request.url, cache: request.cache });
        entries.set(request.url, `cached ${new URL(request.url).pathname}`);
      }
    },
    match: async (key: string) => entries.get(absolute(key)),
  };
}

async function start(files: string[] = SHELL) {
  vi.resetModules();
  listeners = {};
  vi.stubGlobal('__BUILD_ID__', 'new');
  vi.stubGlobal('__SHELL_FILES__', files);
  vi.stubGlobal('self', {
    location: new URL('/sw.js', ORIGIN),
    clients: { claim: async () => { claimed = true; } },
    skipWaiting: async () => { skipped++; },
    addEventListener: (type: string, listener: Listener) => { listeners[type] = listener; },
  });
  vi.stubGlobal('caches', {
    open: async (name: string) => cache(name),
    keys: async () => [...stored.keys()],
    delete: async (name: string) => stored.delete(name),
  });
  vi.stubGlobal('Request', class {
    url: string;
    cache: string | undefined;
    constructor(input: string, init?: { cache?: string }) { this.url = absolute(input); this.cache = init?.cache; }
  });
  vi.stubGlobal('fetch', network);
  await import('../../src/sw.ts');
}

async function lifecycle(type: 'install' | 'activate') {
  let work: Promise<unknown> = Promise.resolve();
  listeners[type]({ waitUntil: (promise: Promise<unknown>) => { work = promise; } });
  await work;
}

// Resolves undefined when the worker leaves the request to the browser.
async function request(path: string, mode = 'cors', method = 'GET') {
  let answer: Promise<unknown> | undefined;
  listeners.fetch({ request: { url: new URL(path, ORIGIN).href, method, mode },
    respondWith: (response: Promise<unknown>) => { answer = response; } });
  return answer;
}

describe('service worker', () => {
  beforeEach(() => {
    stored = new Map();
    added = [];
    claimed = false;
    skipped = 0;
    network = vi.fn(async () => { throw new TypeError('offline'); });
  });

  it('precaches the whole shell past the HTTP cache', async () => {
    await start();
    await lifecycle('install');
    expect([...stored.keys()]).toEqual(['shell-new']);
    expect(added).toEqual(SHELL.map((path) => ({ url: ORIGIN + path, cache: 'reload' })));
  });

  it('deletes older shell caches on activate and leaves other caches', async () => {
    stored.set('shell-old', new Map());
    stored.set('fonts-v1', new Map());
    await start();
    await lifecycle('install');
    await lifecycle('activate');
    expect([...stored.keys()].sort()).toEqual(['fonts-v1', 'shell-new']);
    expect(claimed).toBe(true);
  });

  it('takes over early only when the page asks', async () => {
    await start();
    await lifecycle('install');
    expect(skipped).toBe(0);
    listeners.message!({ data: null });
    listeners.message!({ data: { type: 'OTHER' } });
    expect(skipped).toBe(0);
    listeners.message!({ data: { type: 'SKIP_WAITING' } });
    expect(skipped).toBe(1);
  });

  it('serves every screen and the shell files offline', async () => {
    await start();
    await lifecycle('install');
    for (const path of ['/', '/saved', '/reader/houbungla/1?setlist=2']) {
      expect(await request(path, 'navigate')).toBe('cached /');
    }
    expect(await request('/assets/index-abc.js')).toBe('cached /assets/index-abc.js');
    expect(network).not.toHaveBeenCalled();
  });

  it('goes to the network when a shell file is missing from the cache', async () => {
    network = vi.fn(async () => 'from the network');
    await start();
    expect(await request('/', 'navigate')).toBe('from the network');
  });

  const packPaths = ['/pack/manifest.json', '/pack/manifest.json.sig', '/pack/hymns-v1-00000000.klp', '/pack',
    '/Pack/manifest.json', '/PACK/hymns-v1-00000000.klp', '/%70ack/manifest.json', '/%50%41%43%4B/x',
    '/pack%2Fmanifest.json', '/sub/pack/manifest.json', '/%E0%A4%A'];
  it.each(packPaths)('leaves %s alone, even as a navigation', async (path) => {
    await start([...SHELL, path]);
    await lifecycle('install');
    expect(await request(path)).toBeUndefined();
    expect(await request(path, 'navigate')).toBeUndefined();
    expect(added.map((entry) => entry.url)).toEqual(SHELL.map((file) => ORIGIN + file));
  });

  it('does not mistake look-alike paths for hymn data', async () => {
    await start();
    await lifecycle('install');
    for (const path of ['/packages', '/backpack']) expect(await request(path, 'navigate')).toBe('cached /');
  });

  it('leaves other origins, other methods and unlisted files to the browser, storing nothing', async () => {
    await start();
    await lifecycle('install');
    expect(await request('https://example.org/assets/index-abc.js')).toBeUndefined();
    expect(await request('https://example.org/', 'navigate')).toBeUndefined();
    expect(await request('/', 'navigate', 'POST')).toBeUndefined();
    expect(await request('/fixture-data/manifest.json')).toBeUndefined();
    expect(await request('/sw.js')).toBeUndefined();
    expect(stored.get('shell-new')!.size).toBe(SHELL.length);
  });
});
