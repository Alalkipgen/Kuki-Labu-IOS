// The stored look: read as written, drawn on <html> and mirrored for the next first paint; the
// Customizer's overrides saved, backed up and drawn inline (W-138).
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportBackup, restoreBackup } from '../../src/data/backupIO.ts';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { patchOverrides, pickStyle, readLook, saveOverrides, undoPick } from '../../src/data/lookSettings.ts';
import { parse } from '../../src/domain/backup.ts';
import { defaults } from '../../src/domain/uiVariants.ts';
import { homeCardWriter, type HomeCardKey } from '../../src/state/homeCards.ts';
import { applyCustomLook, applyLook, CUSTOM_LOOK_KEY, mirroredIconPack } from '../../src/platform/look.ts';

afterEach(() => vi.unstubAllGlobals());
const open = () => openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);

describe('look', () => {
  it('reads the stored names without replacing unknown ones', async () => {
    const db = await open();
    expect(await readLook(db)).toEqual({ style: null, theme: null, overrides: defaults() });
    await transact(db, 'settings', 'readwrite', (tx) => {
      tx.objectStore('settings').put('NEO_BRUTAL', 'ui_style');
      tx.objectStore('settings').put('DYNAMIC', 'theme');
      tx.objectStore('settings').put('{"accentColor":"TEAL","sliderStyle":"UNKNOWN"}', 'ui_variant_overrides');
    });
    expect(await readLook(db)).toEqual({ style: 'NEO_BRUTAL', theme: 'DYNAMIC', overrides: { ...defaults(), accentColor: 'TEAL' } });
    db.close();
  });

  it('saves the overrides, drops them at the defaults and keeps them through a backup', async () => {
    const db = await open();
    const custom = { ...defaults(), cardStyle: 'BRUTAL', glassBlurDp: 20, lyricsHeaderStyle: 'CLASSIC' };
    await saveOverrides(db, custom);
    expect((await readLook(db)).overrides).toEqual(custom);
    const backup = parse(await exportBackup(db, 100));
    if (backup.kind !== 'ok') throw new Error('invalid export');
    expect(backup.contents.settings.get('ui_variant_overrides')).toMatchObject({ kind: 'string' });
    await saveOverrides(db, defaults());
    const stored = await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('ui_variant_overrides'));
    expect(stored.result).toBeUndefined();
    const restored = await open();
    await restoreBackup(restored, backup.contents, 100, () => 'id');
    expect((await readLook(restored)).overrides).toEqual(custom);
    db.close(); restored.close();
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

  it('draws a customized look inline, keeps the font and clears it at the defaults', () => {
    const props = new Map<string, string>([['--kl-font', 'Lora'], ['--kl-accent', 'old']]);
    const style = { setProperty: (k: string, v: string) => props.set(k, v), removeProperty: (k: string) => props.delete(k), [Symbol.iterator]: () => [...props.keys()][Symbol.iterator]() };
    const root = { dataset: {} as Record<string, string>, style };
    const stored = new Map<string, string>();
    vi.stubGlobal('document', { documentElement: root });
    vi.stubGlobal('localStorage', { setItem: (k: string, v: string) => stored.set(k, v), removeItem: (k: string) => stored.delete(k) });
    applyCustomLook('--kl-accent:rgba(13, 148, 136, 1);--kl-radius-card:4px', 'SEPARATE_CARDS', 'NEON_GLOW', 'ROUNDED');
    expect([...props]).toEqual([['--kl-font', 'Lora'], ['--kl-accent', 'rgba(13, 148, 136, 1)'], ['--kl-radius-card', '4px']]);
    expect(root.dataset).toEqual({ list: 'SEPARATE_CARDS', slider: 'NEON_GLOW' });
    expect(JSON.parse(stored.get(CUSTOM_LOOK_KEY)!)).toEqual({ css: '--kl-accent:rgba(13, 148, 136, 1);--kl-radius-card:4px', list: 'SEPARATE_CARDS', slider: 'NEON_GLOW', pack: 'ROUNDED' });
    applyCustomLook('', 'ONE_PANEL', 'SLIM_MINIMAL', 'ROUNDED');
    expect([...props]).toEqual([['--kl-font', 'Lora']]);
    expect(stored.has(CUSTOM_LOOK_KEY)).toBe(false);
  });

  it('mirrors a chosen icon pack alone for the first render (W-139)', () => {
    const root = { dataset: {} as Record<string, string>, style: { setProperty: () => {}, removeProperty: () => {}, [Symbol.iterator]: () => [][Symbol.iterator]() } };
    const stored = new Map<string, string>();
    vi.stubGlobal('document', { documentElement: root });
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v), removeItem: (k: string) => stored.delete(k) });
    expect(mirroredIconPack()).toBeUndefined();
    applyCustomLook('', 'ONE_PANEL', 'SLIM_MINIMAL', 'WORSHIP_CLASSIC');
    expect(mirroredIconPack()).toBe('WORSHIP_CLASSIC');
    applyCustomLook('', 'ONE_PANEL', 'SLIM_MINIMAL', 'ROUNDED');
    expect(mirroredIconPack()).toBeUndefined();
    stored.set(CUSTOM_LOOK_KEY, '{');
    expect(mirroredIconPack()).toBeUndefined();
  });
});

describe('Home switches (W-69)', () => {
  it('patches overrides in one transaction, so two quick changes both stay', async () => {
    const db = await open();
    await saveOverrides(db, { ...defaults(), accentColor: 'TEAL' });
    await Promise.all([patchOverrides(db, { showHymnOfDay: true }), patchOverrides(db, { showContinueCard: false }), patchOverrides(db, { lyricsHeaderStyle: 'CLASSIC' })]);
    expect((await readLook(db)).overrides).toEqual({ ...defaults(), accentColor: 'TEAL', showHymnOfDay: true, showContinueCard: false, lyricsHeaderStyle: 'CLASSIC' });
    await patchOverrides(db, { accentColor: defaults().accentColor, showHymnOfDay: false, showContinueCard: true, lyricsHeaderStyle: defaults().lyricsHeaderStyle });
    const stored = await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('ui_variant_overrides'));
    expect(stored.result).toBeUndefined();
    db.close();
  });

  it('keeps both Home cards through a theme switch, its undo and a backup', async () => {
    const db = await open();
    await patchOverrides(db, { showHymnOfDay: true, showContinueCard: false, cardStyle: 'BRUTAL' });
    const undo = await pickStyle(db, 'NEO_BRUTAL');
    expect((await readLook(db)).overrides).toMatchObject({ showHymnOfDay: true, showContinueCard: false, cardStyle: defaults().cardStyle });
    await undoPick(db, undo!);
    expect((await readLook(db)).overrides).toMatchObject({ showHymnOfDay: true, showContinueCard: false, cardStyle: 'BRUTAL' });
    const backup = parse(await exportBackup(db, 100));
    if (backup.kind !== 'ok') throw new Error('invalid export');
    const restored = await open();
    await restoreBackup(restored, backup.contents, 100, () => 'id');
    expect((await readLook(restored)).overrides).toMatchObject({ showHymnOfDay: true, showContinueCard: false });
    db.close(); restored.close();
  });
});

describe('Settings Home switches: rapid toggles (W-69)', () => {
  it('saves two rapid Home toggles, neither dropped while the first is still saving', async () => {
    const db = await open();
    const calls: unknown[] = [], settled: [HomeCardKey, boolean, boolean][] = [];
    const set = homeCardWriter(async (change) => { calls.push(change); await patchOverrides(db, change); },
      (key, ok, idle) => settled.push([key, ok, idle]));
    const first = set('showHymnOfDay', true), second = set('showContinueCard', false);
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(calls).toEqual([{ showHymnOfDay: true }, { showContinueCard: false }]);
    expect((await readLook(db)).overrides).toMatchObject({ showHymnOfDay: true, showContinueCard: false });
    expect(settled).toEqual([['showHymnOfDay', true, true], ['showContinueCard', true, true]]);
    db.close();
  });

  it('keeps the last of two rapid taps on the same switch, in order', async () => {
    const db = await open();
    const settled: boolean[] = [];
    const set = homeCardWriter((change) => patchOverrides(db, change), (_key, _ok, idle) => settled.push(idle));
    await Promise.all([set('showContinueCard', false), set('showContinueCard', true), set('showHymnOfDay', true), set('showHymnOfDay', false)]);
    expect((await readLook(db)).overrides).toMatchObject({ showContinueCard: true, showHymnOfDay: false });
    expect(settled).toEqual([false, true, false, true]);
    db.close();
  });

  it('reports a failed write and still saves the next one', async () => {
    const db = await open();
    let fail = true;
    const results: boolean[] = [];
    const set = homeCardWriter(async (change) => { if (fail) { fail = false; throw new Error('write failed'); } await patchOverrides(db, change); },
      (_key, ok) => results.push(ok));
    await Promise.all([set('showHymnOfDay', true), set('showContinueCard', false)]);
    expect(results).toEqual([false, true]);
    expect((await readLook(db)).overrides).toMatchObject({ showHymnOfDay: false, showContinueCard: false });
    db.close();
  });
});
