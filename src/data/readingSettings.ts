// Reader settings: read the Android chorus preference from the separate user database.
import { clampDelaySec, clampDurationSec, parsePerSongDurations, serializePerSongDurations } from '../domain/autoScrollMath.ts';
import { READER_LAYOUTS } from '../models/readerLocalSettings.ts';
import type { AutoScrollSettings } from '../models/autoScroll.ts';
import { parseOverrides, serializeOverrides } from '../domain/uiVariants.ts';
import { DEFAULT_SETTINGS, appTextScaleFromStored } from '../models/settings.ts';
import { readerBackground, type ReaderBackground } from '../models/readerBackground.ts';
import { readerTypography, type ReaderTypography } from '../models/readingTypography.ts';
import type { ReaderVisibility, ReaderVisibilityKey } from '../models/readerVisibility.ts';
import { transact } from './db.ts';

export async function readRepeatChorusFull(db: IDBDatabase): Promise<boolean> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('repeat_chorus_full'))).result;
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.repeat_chorus_full;
}

export async function readShowSolfa(db: IDBDatabase): Promise<boolean> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('show_solfa'))).result;
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.show_solfa;
}

export async function readShowChords(db: IDBDatabase): Promise<boolean> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('show_chords'))).result;
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.show_chords;
}

export async function readReaderTypography(db: IDBDatabase): Promise<ReaderTypography> {
  const requests = await transact(db, 'settings', 'readonly', (tx) => {
    const store = tx.objectStore('settings');
    return { step: store.get('reader_text_step'), custom: store.get('reader_custom_text_size_sp'), spacing: store.get('reader_line_height_step') };
  });
  return readerTypography(requests.step.result, requests.custom.result, requests.spacing.result);
}

// Decode the Android layout name; individual layout rendering arrives in focused slices.
export async function readReaderLayout(db: IDBDatabase): Promise<string> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('ui_variant_overrides'))).result;
  const layout = parseOverrides(typeof value === 'string' ? value : null).readerLayout;
  return typeof layout === 'string' ? layout : 'CARDED';
}

export async function readReaderBackground(db: IDBDatabase): Promise<ReaderBackground | null> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('reader_background'))).result;
  return readerBackground(value);
}

export async function readKeepScreenOn(db: IDBDatabase): Promise<boolean> {
  const value = (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('keep_screen_on'))).result;
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.keep_screen_on;
}

export async function readFontPreset(db: IDBDatabase): Promise<unknown> {
  return (await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('font_preset'))).result;
}

// App text size (Android's app_text_scale_percent): anything but 80, 90, 100, 115 or 130 reads as 100.
export async function readAppTextScale(db: IDBDatabase): Promise<number> {
  return appTextScaleFromStored((await transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('app_text_scale_percent'))).result);
}

export async function writeAppTextScale(db: IDBDatabase, percent: number): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(appTextScaleFromStored(percent), 'app_text_scale_percent'));
}

export async function writeFontPreset(db: IDBDatabase, preset: string): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(preset, 'font_preset'));
}

export async function writeReaderTextSize(db: IDBDatabase, size: number): Promise<void> {
  const value = Math.max(10, Math.min(40, Math.round(size)));
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(value, 'reader_custom_text_size_sp'));
}

export async function writeReaderLineSpacing(db: IDBDatabase, step: number): Promise<void> {
  const value = Math.max(0, Math.min(2, Math.round(step)));
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(value, 'reader_line_height_step'));
}

export async function readReaderVisibility(db: IDBDatabase): Promise<ReaderVisibility> {
  const [show_solfa, show_chords, repeat_chorus_full, keep_screen_on, advance] = await Promise.all([
    readShowSolfa(db), readShowChords(db), readRepeatChorusFull(db), readKeepScreenOn(db),
    transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('setlist_auto_advance')),
  ]);
  return { show_solfa, show_chords, repeat_chorus_full, keep_screen_on, setlist_auto_advance: typeof advance.result === 'boolean' ? advance.result : DEFAULT_SETTINGS.setlist_auto_advance };
}

export async function writeReaderVisibility(db: IDBDatabase, key: ReaderVisibilityKey, value: boolean): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => tx.objectStore('settings').put(value, key));
}

export async function readAutoScroll(db: IDBDatabase, key: string): Promise<AutoScrollSettings> {
  const requests = await transact(db, 'settings', 'readonly', (tx) => {
    const store = tx.objectStore('settings');
    return { global: store.get('auto_scroll_duration_sec'), delay: store.get('auto_scroll_delay_sec'), songs: store.get('per_song_auto_scroll'), advance: store.get('setlist_auto_advance') };
  });
  const global = requests.global.result;
  const delay = requests.delay.result;
  const songs = requests.songs.result;
  const globalDuration = clampDurationSec(typeof global === 'number' && Number.isFinite(global) ? global : (DEFAULT_SETTINGS.auto_scroll_duration_sec ?? 150));
  return { globalDuration, duration: parsePerSongDurations(typeof songs === 'string' ? songs : null).get(key) ?? globalDuration,
    delay: clampDelaySec(typeof delay === 'number' && Number.isFinite(delay) ? delay : (DEFAULT_SETTINGS.auto_scroll_delay_sec ?? 0)),
    autoAdvance: typeof requests.advance.result === 'boolean' ? requests.advance.result : DEFAULT_SETTINGS.setlist_auto_advance };
}

export async function writeSongDuration(db: IDBDatabase, key: string, duration: number | null): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings');
    const request = store.get('per_song_auto_scroll');
    request.onsuccess = () => {
      const songs = parsePerSongDurations(typeof request.result === 'string' ? request.result : null);
      songs.delete(key);
      if (duration !== null) songs.set(key, clampDurationSec(duration));
      store.put(serializePerSongDurations(songs), 'per_song_auto_scroll');
    };
  });
}

// Local controls use Android's saved keys; update layout without losing other overrides.
export async function readLocalReaderSettings(db: IDBDatabase): Promise<{ duration: number; delay: number; background: number; layout: string }> {
  const [scroll, layout, background] = await Promise.all([readAutoScroll(db, ''), readReaderLayout(db),
    transact(db, 'settings', 'readonly', (tx) => tx.objectStore('settings').get('reader_background'))]);
  const value = background.result;
  return { duration: scroll.globalDuration, delay: scroll.delay, layout,
    background: typeof value === 'number' && Number.isInteger(value) ? Math.max(0, Math.min(5, value)) : 0 };
}
export async function writeLocalReaderSetting(db: IDBDatabase, key: 'duration' | 'delay' | 'background' | 'layout', value: number | string): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings');
    if (key === 'layout' && typeof value === 'string' && (READER_LAYOUTS as readonly string[]).includes(value)) {
      const request = store.get('ui_variant_overrides');
      request.onsuccess = () => {
        const overrides = parseOverrides(typeof request.result === 'string' ? request.result : null);
        overrides.readerLayout = String(value);
        store.put(serializeOverrides(overrides), 'ui_variant_overrides');
      };
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      if (key === 'duration') store.put(clampDurationSec(Math.round(value)), 'auto_scroll_duration_sec');
      if (key === 'delay') store.put(clampDelaySec(Math.round(value)), 'auto_scroll_delay_sec');
      if (key === 'background') store.put(Math.max(0, Math.min(5, Math.round(value))), 'reader_background');
    }
  });
}

export async function readCardChoice(db: IDBDatabase): Promise<{ style: string | null; aspect: string | null }> {
  const requests = await transact(db, 'settings', 'readonly', (tx) => {
    const store = tx.objectStore('settings');
    return { style: store.get('lyric_card_style'), aspect: store.get('lyric_card_aspect') };
  });
  const text = (value: unknown) => typeof value === 'string' ? value : null;
  return { style: text(requests.style.result), aspect: text(requests.aspect.result) };
}

export async function writeCardChoice(db: IDBDatabase, style: string, aspect: string): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings');
    store.put(style, 'lyric_card_style'); store.put(aspect, 'lyric_card_aspect');
  });
}
