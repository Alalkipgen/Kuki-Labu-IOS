// Service-worker registration and update detection (docs/ARCHITECTURE.md §9). It only reports
// that a new version is waiting; apply() lets it take over when the reader taps Reload (W-66).
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface ShellUpdates {
  /** A newer app version is installed and waiting for this one to close. */
  readonly ready: boolean;
  /** Calls the listener once an update is ready, at once if it already is. Returns unsubscribe. */
  onReady(listener: () => void): () => void;
  /** Lets the waiting version take over, then reloads the page into it. */
  apply(): void;
}

export interface RegisterEnv {
  container?: ServiceWorkerContainer;
  document?: Pick<Document, 'addEventListener' | 'visibilityState'>;
  now?: () => number;
  reload?: () => void;
}

// Resolves null where service workers are missing or refuse to register (a private tab, a dev
// server): the app still runs, it just cannot start offline.
export async function registerServiceWorker({
  container = globalThis.navigator?.serviceWorker,
  document = globalThis.document,
  now = Date.now,
  reload = () => globalThis.location.reload(),
}: RegisterEnv = {}): Promise<ShellUpdates | null> {
  if (!container) return null;
  let registration: ServiceWorkerRegistration;
  try {
    registration = await container.register('/sw.js', { updateViaCache: 'none' });
  } catch {
    return null;
  }
  let ready = false;
  const listeners = new Set<() => void>();
  // Without a controller this is the first install, not an update.
  const markReady = () => {
    if (ready || !container.controller) return;
    ready = true;
    for (const listener of listeners) listener();
    listeners.clear();
  };
  const watch = (worker: ServiceWorker | null) => {
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') markReady();
    });
  };
  if (registration.waiting) markReady();
  watch(registration.installing);
  registration.addEventListener('updatefound', () => watch(registration.installing));

  let checked = now();
  document?.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || now() - checked < UPDATE_CHECK_INTERVAL_MS) return;
    checked = now();
    // Offline is normal; the next check comes later.
    registration.update().catch(() => {});
  });

  return {
    get ready() { return ready; },
    onReady(listener) {
      if (ready) listener();
      else listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    apply() {
      const waiting = registration.waiting;
      // Already active (another window applied it): a reload is enough.
      if (!waiting) { reload(); return; }
      container.addEventListener('controllerchange', () => reload(), { once: true });
      waiting.postMessage({ type: 'SKIP_WAITING' });
    },
  };
}
