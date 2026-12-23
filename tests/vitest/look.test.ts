// The stored look: read as written, drawn on <html> and mirrored for the next first paint.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { readLook } from '../../src/data/lookSettings.ts';
import { applyLook } from '../../src/platform/look.ts';

afterEach(() => vi.unstubAllGlobals());

describe('look', () => {
  it('reads the stored names without replacing unknown ones', async () => {
    const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
    expect(await readLook(db)).toEqual({ style: null, theme: null });
    await transact(db, 'settings', 'readwrite', (tx) => {
      tx.objectStore('settings').put('NEO_BRUTAL', 'ui_style');
      tx.objectStore('settings').put('DYNAMIC', 'theme');
    });
    expect(await readLook(db)).toEqual({ style: 'NEO_BRUTAL', theme: 'DYNAMIC' });
    db.close();
  });

  it('draws the look at once, even when storage refuses the mirror', () => {
    const root = { dataset: {} as Record<string, string> };
    const stored = new Map<string, string>();
    vi.stubGlobal('document', { documentElement: root });
    vi.stubGlobal('localStorage', { setItem: (k: string, v: string) => stored.set(k, v) });
    applyLook('SOFT_CLAY', null);
    expect(root.dataset).toEqual({ style: 'SOFT_CLAY', theme: 'SYSTEM' });
    expect([...stored]).toEqual([['kl.ui_style', 'SOFT_CLAY'], ['kl.theme', 'SYSTEM']]);
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('refused'); } });
    applyLook(null, 'SEPIA');
    expect(root.dataset).toEqual({ style: 'LIQUID_GLASS', theme: 'SEPIA' });
  });
});
