// App text size (W-148): Android's app_text_scale_percent stored, drawn as --kl-app-scale on <html>,
// mirrored for the boot script, kept by a customized look and carried through a backup.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportBackup, restoreBackup } from '../../src/data/backupIO.ts';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { readAppTextScale, writeAppTextScale } from '../../src/data/readingSettings.ts';
import { parse } from '../../src/domain/backup.ts';
import { APP_TEXT_SCALES } from '../../src/models/settings.ts';
import { applyCustomLook, applyTextScale, mirroredTextScale, TEXT_SCALE_KEY } from '../../src/platform/look.ts';
import html from '../../index.html?raw';

afterEach(() => vi.unstubAllGlobals());
const open = () => openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
function fakeRoot() {
  const props = new Map<string, string>();
  const style = { setProperty: (k: string, v: string) => props.set(k, v), removeProperty: (k: string) => props.delete(k), [Symbol.iterator]: () => [...props.keys()][Symbol.iterator]() };
  const stored = new Map<string, string>();
  vi.stubGlobal('document', { documentElement: { dataset: {} as Record<string, string>, style } });
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v), removeItem: (k: string) => stored.delete(k) });
  return { props, stored };
}

describe('app text size', () => {
  it('stores Android\'s five steps and reads anything else as 100', async () => {
    const db = await open();
    expect(await readAppTextScale(db)).toBe(100);
    for (const percent of APP_TEXT_SCALES) {
      await writeAppTextScale(db, percent);
      expect(await readAppTextScale(db)).toBe(percent);
    }
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(125, 'app_text_scale_percent'));
    expect(await readAppTextScale(db)).toBe(100);
    await writeAppTextScale(db, 77);
    const stored = await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('app_text_scale_percent'));
    expect(stored.result).toBe(100);
    db.close();
  });

  it('keeps the size through a backup and its restore', async () => {
    const db = await open();
    await writeAppTextScale(db, 130);
    const backup = parse(await exportBackup(db, 100));
    if (backup.kind !== 'ok') throw new Error('invalid export');
    expect(backup.contents.settings.get('app_text_scale_percent')).toMatchObject({ kind: 'number' });
    const restored = await open();
    await writeAppTextScale(restored, 80);
    await restoreBackup(restored, backup.contents, 100, () => 'id');
    expect(await readAppTextScale(restored)).toBe(130);
    db.close(); restored.close();
  });

  it('draws the scale inline on <html>, mirrors it and clears both at 100', () => {
    const { props, stored } = fakeRoot();
    applyTextScale(130);
    expect(props.get('--kl-app-scale')).toBe('1.3');
    expect(stored.get(TEXT_SCALE_KEY)).toBe('130');
    applyTextScale(80);
    expect(props.get('--kl-app-scale')).toBe('0.8');
    applyTextScale(100);
    expect(props.has('--kl-app-scale')).toBe(false);
    expect(stored.has(TEXT_SCALE_KEY)).toBe(false);
  });

  it('still draws the size when storage refuses the mirror', () => {
    const { props } = fakeRoot();
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('refused'); }, removeItem: () => { throw new Error('refused'); } });
    applyTextScale(115);
    expect(props.get('--kl-app-scale')).toBe('1.15');
  });

  it('survives a customized look being drawn or cleared', () => {
    const { props } = fakeRoot();
    applyTextScale(90);
    applyCustomLook('--kl-accent:rgba(13, 148, 136, 1)', 'SEPARATE_CARDS', 'NEON_GLOW', 'ROUNDED');
    expect(props.get('--kl-app-scale')).toBe('0.9');
    applyCustomLook('', 'ONE_PANEL', 'SLIM_MINIMAL', 'ROUNDED');
    expect([...props]).toEqual([['--kl-app-scale', '0.9']]);
  });

  it('boots only the four other steps from the mirror', () => {
    const boot = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'));
    for (const [mirror, expected] of [['130', '1.3'], ['80', '0.8'], ['115', '1.15'], ['125', undefined], ['100', undefined], [null, undefined]] as const) {
      const { props, stored } = fakeRoot();
      if (mirror !== null) stored.set(TEXT_SCALE_KEY, mirror);
      new Function(boot)();
      expect(props.get('--kl-app-scale')).toBe(expected);
    }
  });

  it('starts Settings at the mirrored step, validated like the boot script', () => {
    for (const [mirror, expected] of [['130', 130], ['80', 80], ['115', 115], ['125', 100], ['abc', 100], [null, 100]] as const) {
      const { stored } = fakeRoot();
      if (mirror !== null) stored.set(TEXT_SCALE_KEY, mirror);
      expect(mirroredTextScale()).toBe(expected);
    }
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('refused'); } });
    expect(mirroredTextScale()).toBe(100);
  });
});
