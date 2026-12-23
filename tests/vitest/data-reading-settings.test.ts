import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { readAutoScroll, writeSongDuration, readLocalReaderSettings, writeLocalReaderSetting, readKeepScreenOn, readReaderBackground, readReaderLayout, readReaderTypography, readReaderVisibility, readRepeatChorusFull, readShowSolfa, readCardChoice, writeCardChoice, writeReaderLineSpacing, writeReaderTextSize, writeReaderVisibility } from '../../src/data/readingSettings.ts';

describe('reader chorus setting', () => {
  it('defaults to full and reads an explicit boolean from user storage', async () => {
    const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
    expect(await readRepeatChorusFull(db)).toBe(true);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(false, 'repeat_chorus_full'));
    expect(await readRepeatChorusFull(db)).toBe(false);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put('false', 'repeat_chorus_full'));
    expect(await readRepeatChorusFull(db)).toBe(true);
    expect(await readShowSolfa(db)).toBe(true);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(false, 'show_solfa'));
    expect(await readShowSolfa(db)).toBe(false);
    expect(await readReaderTypography(db)).toEqual({ size: 16, lineHeight: 1.5 });
    await transact(db, 'settings', 'readwrite', (tx) => {
      const store = tx.objectStore('settings');
      store.put(3, 'reader_text_step'); store.put(2, 'reader_line_height_step');
    });
    expect(await readReaderTypography(db)).toEqual({ size: 26, lineHeight: 1.8 });
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(35, 'reader_custom_text_size_sp'));
    expect(await readReaderTypography(db)).toEqual({ size: 35, lineHeight: 1.8 });
    expect(await readKeepScreenOn(db)).toBe(true);
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(false, 'keep_screen_on'));
    expect(await readKeepScreenOn(db)).toBe(false);
    expect(await readReaderBackground(db)).toBeNull();
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(5, 'reader_background'));
    expect((await readReaderBackground(db))?.canvas).toBe('#0F172A');
    await writeReaderTextSize(db, 99); await writeReaderLineSpacing(db, -1);
    expect(await readReaderTypography(db)).toEqual({ size: 40, lineHeight: 1.3 });
    await writeReaderTextSize(db, 23); await writeReaderLineSpacing(db, 2);
    expect(await readReaderTypography(db)).toEqual({ size: 23, lineHeight: 1.8 });
    expect((await readReaderVisibility(db)).show_solfa).toBe(false);
    await writeReaderVisibility(db, 'show_solfa', true);
    expect((await readReaderVisibility(db)).show_solfa).toBe(true);
    db.close();
  });
});


it('stores synthetic per-song auto-scroll duration and resets to the global value', async () => {
  const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
  await expect(readAutoScroll(db, 'fixture:1')).resolves.toEqual({ duration: 150, globalDuration: 150, delay: 0, autoAdvance: false });
  await writeReaderVisibility(db, 'setlist_auto_advance', true);
  expect((await readAutoScroll(db, 'fixture:1')).autoAdvance).toBe(true);
  expect((await readReaderVisibility(db)).setlist_auto_advance).toBe(true);
  await writeSongDuration(db, 'fixture:1', 170);
  expect((await readAutoScroll(db, 'fixture:1')).duration).toBe(170);
  await writeSongDuration(db, 'fixture:1', null);
  expect((await readAutoScroll(db, 'fixture:1')).duration).toBe(150);
  db.close();
});


it('reads the reader layout from Android variant overrides', async () => {
  const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
  expect(await readReaderLayout(db)).toBe('CARDED');
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put('{"readerLayout":"CENTERED"}', 'ui_variant_overrides'));
  expect(await readReaderLayout(db)).toBe('CENTERED');
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put('{"readerLayout":"MINIMAL_ZEN"}', 'ui_variant_overrides'));
  expect(await readReaderLayout(db)).toBe('MINIMAL_ZEN');
  for (const value of ['{"readerLayout":"CARDED"}', '{"readerLayout":"FUTURE"}', 'invalid']) {
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(value, 'ui_variant_overrides'));
    expect(await readReaderLayout(db)).toBe('CARDED');
  }
  db.close();
});


it('persists local defaults and preserves other variant overrides', async () => {
  const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
  expect(await readLocalReaderSettings(db)).toEqual({ duration: 150, delay: 0, background: 0, layout: 'CARDED' });
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put('{"readerLayout":"CARDED","showRecentlyViewed":false}', 'ui_variant_overrides'));
  await writeLocalReaderSetting(db, 'duration', 210);
  await writeLocalReaderSetting(db, 'delay', 5);
  await writeLocalReaderSetting(db, 'background', 5);
  await writeLocalReaderSetting(db, 'layout', 'CENTERED');
  expect(await readLocalReaderSettings(db)).toEqual({ duration: 210, delay: 5, background: 5, layout: 'CENTERED' });
  expect(await readAutoScroll(db, 'fixture:1')).toEqual({ duration: 210, globalDuration: 210, delay: 5, autoAdvance: false });
  const stored = await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('ui_variant_overrides'));
  expect(JSON.parse(stored.result).showRecentlyViewed).toBe(false);
  await writeLocalReaderSetting(db, 'layout', 'INVALID');
  expect(await readReaderLayout(db)).toBe('CENTERED');
  db.close();
});

describe('lyric card choice', () => {
  it('keeps the colour and size under Android\'s keys and ignores non-text values', async () => {
    const db = await openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
    expect(await readCardChoice(db)).toEqual({ style: null, aspect: null });
    await writeCardChoice(db, 'PARCHMENT', 'STORY');
    expect(await readCardChoice(db)).toEqual({ style: 'PARCHMENT', aspect: 'STORY' });
    await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(3, 'lyric_card_style'));
    expect(await readCardChoice(db)).toEqual({ style: null, aspect: 'STORY' });
    db.close();
  });
});
