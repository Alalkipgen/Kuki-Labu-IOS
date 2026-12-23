import { describe, expect, it, vi } from 'vitest';
import { keepScreenAwake } from '../../src/platform/wakeLock.ts';

class Page extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
  show(value: DocumentVisibilityState) { this.visibilityState = value; this.dispatchEvent(new Event('visibilitychange')); }
}
class Lock extends EventTarget {
  released = false;
  release = vi.fn(async () => { this.released = true; this.dispatchEvent(new Event('release')); });
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

describe('reader wake lock', () => {
  it('acquires, reacquires after return, and releases when reader closes', async () => {
    const page = new Page();
    const locks: Lock[] = [];
    const request = vi.fn(async () => { const lock = new Lock(); locks.push(lock); return lock; });
    const stop = keepScreenAwake({ request } as unknown as WakeLock, page as unknown as Document);
    await flush();
    expect(request).toHaveBeenCalledWith('screen');
    page.show('hidden'); await locks[0]!.release(); page.show('visible'); await flush();
    expect(request).toHaveBeenCalledTimes(2);
    stop(); await flush();
    expect(locks[1]!.release).toHaveBeenCalledOnce();
    page.show('visible'); await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });
  it('reacquires if browser release arrives just after visibility returns', async () => {
    const page = new Page();
    const locks: Lock[] = [];
    const request = vi.fn(async () => { const lock = new Lock(); locks.push(lock); return lock; });
    const stop = keepScreenAwake({ request } as unknown as WakeLock, page as unknown as Document);
    await flush();
    page.show('hidden'); page.show('visible'); await locks[0]!.release(); await flush();
    expect(request).toHaveBeenCalledTimes(2);
    stop();
  });
  it('releases a lock which arrives after the reader closes', async () => {
    const page = new Page(), lock = new Lock();
    let resolve!: (lock: Lock) => void;
    const request = vi.fn(() => new Promise<Lock>((done) => { resolve = done; }));
    const stop = keepScreenAwake({ request } as unknown as WakeLock, page as unknown as Document);
    stop(); resolve(lock); await flush();
    expect(lock.release).toHaveBeenCalledOnce();
  });
  it('handles denied requests without throwing', async () => {
    const page = new Page();
    const stop = keepScreenAwake({ request: async () => { throw new Error('denied'); } } as unknown as WakeLock, page as unknown as Document);
    await flush(); stop();
  });
});
