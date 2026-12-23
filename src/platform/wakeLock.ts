// Keep the reader awake while visible; a hidden document loses its lock in the browser.
export function keepScreenAwake(wakeLock: WakeLock = navigator.wakeLock, page: Document = document): () => void {
  let active = true;
  let current: WakeLockSentinel | null = null;
  let pending = false;
  let retry = false;
  let resumed = false;

  const acquire = async (): Promise<void> => {
    if (!active || page.visibilityState !== 'visible') return;
    if (current && !current.released) return;
    if (pending) { retry = true; return; }
    resumed = false;
    pending = true;
    try {
      const lock = await wakeLock.request('screen');
      if (!active || page.visibilityState !== 'visible') await lock.release();
      else {
        current = lock;
        lock.addEventListener('release', () => {
          if (current === lock) { current = null; if (resumed) void acquire(); }
        });
      }
    } catch {
      // Permission may be denied or the document may have been hidden during the request.
    } finally {
      pending = false;
      if (retry) { retry = false; void acquire(); }
    }
  };
  const visibility = () => { if (page.visibilityState === 'visible') { resumed = true; void acquire(); } };
  page.addEventListener('visibilitychange', visibility);
  void acquire();
  return () => {
    active = false;
    page.removeEventListener('visibilitychange', visibility);
    if (current) void current.release().catch(() => {});
    current = null;
  };
}
