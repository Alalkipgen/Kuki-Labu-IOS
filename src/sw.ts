// Service worker (docs/ARCHITECTURE.md §9): precache the app shell and serve it offline. It never
// answers or stores /pack/ (W-11): the corpus lives only in IndexedDB. Built as a classic script,
// because iOS 15.4 has no module workers.
export {};

declare const __BUILD_ID__: string;
declare const __SHELL_FILES__: readonly string[];

interface ExtendableEvent extends Event { waitUntil(work: Promise<unknown>): void }
interface FetchEvent extends ExtendableEvent { request: Request; respondWith(response: Promise<Response>): void }
interface WorkerScope {
  location: { origin: string };
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  addEventListener(type: 'install' | 'activate', listener: (event: ExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void;
}

const scope = self as unknown as WorkerScope;
const PREFIX = 'shell-';
const CACHE = `${PREFIX}${__BUILD_ID__}`;

// Hymn data is left alone however its path is spelled: any letter case, percent-encoded or not.
// A path that cannot be decoded is left alone too.
function isPackPath(pathname: string): boolean {
  try {
    return /\/pack(?:\/|$)/i.test(decodeURIComponent(pathname));
  } catch {
    return true;
  }
}

const shell = new Set(__SHELL_FILES__.filter((path) => !isPackPath(path)));

async function fromShell(path: string, request: Request): Promise<Response> {
  const cache = await caches.open(CACHE);
  return (await cache.match(path, { ignoreVary: true })) ?? fetch(request);
}

scope.addEventListener('install', (event) => {
  // cache: 'reload' skips the HTTP cache, so one build's files are never mixed with another's.
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(Array.from(shell, (path) => new Request(path, { cache: 'reload' })))));
});

// No automatic skipWaiting: a new version waits until the old one is closed, or until the reader
// taps Reload on "Update ready" (W-66), so one page never mixes two versions' files.
scope.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void scope.skipWaiting();
});

scope.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name))))
    .then(() => scope.clients.claim()));
});

scope.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.location.origin || isPackPath(url.pathname)) return;
  // Every screen is the same document (docs/DESIGN.md §2).
  const path = request.mode === 'navigate' ? '/' : url.pathname;
  if (shell.has(path)) event.respondWith(fromShell(path, request));
});
