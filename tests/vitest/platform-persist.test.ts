// Storage persistence: ask once when needed; every refusal or failure stays best effort.
import { describe, expect, it, vi } from 'vitest';
import { requestPersistence } from '../../src/platform/persist.ts';

const api = (persisted: boolean, grant: boolean) => ({
  persisted: vi.fn(async () => persisted),
  persist: vi.fn(async () => grant),
});

describe('storage persistence', () => {
  it('does not ask again when already persisted', async () => {
    const storage = api(true, false);
    expect(await requestPersistence(storage)).toBe('persisted');
    expect(storage.persist).not.toHaveBeenCalled();
  });
  it('asks and reports the answer', async () => {
    expect(await requestPersistence(api(false, true))).toBe('persisted');
    expect(await requestPersistence(api(false, false))).toBe('bestEffort');
  });
  it('reports unsupported without the API, as before Safari 17', async () => {
    expect(await requestPersistence(undefined)).toBe('unsupported');
    expect(await requestPersistence({})).toBe('unsupported');
    expect(await requestPersistence({ persisted: async () => false })).toBe('unsupported');
  });
  it('treats a thrown error as best effort', async () => {
    const storage = { persisted: async () => false, persist: async () => { throw new Error('denied'); } };
    expect(await requestPersistence(storage)).toBe('bestEffort');
  });
  it('uses the browser storage manager by default', async () => {
    vi.stubGlobal('navigator', { storage: api(false, true) });
    try { expect(await requestPersistence()).toBe('persisted'); } finally { vi.unstubAllGlobals(); }
  });
});
