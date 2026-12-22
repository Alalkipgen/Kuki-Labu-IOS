// Settings restore: Android reset, typed values and three merge-only settings (W-4).
import type { BackupSetting } from '../models/backup.ts';
import { BOOLEAN_KEYS, INTEGER_KEYS, STRING_KEYS, type StoredSettings } from '../models/settings.ts';
import { parsePerSongDurations, serializePerSongDurations } from './autoScrollMath.ts';
import { trimKotlin } from './normalize.ts';
import { parseKotlinLong } from './kotlinInteger.ts';
import { MAX_SAVED_THEMES, parseSavedThemes, serializeSavedThemes } from './uiVariants.ts';

const RESETTABLE = [
  'ui_style', 'theme', 'font_preset', 'reader_text_step', 'reader_custom_text_size_sp', 'keep_screen_on',
  'haptics_enabled', 'reader_line_height_step', 'show_solfa', 'show_chords', 'reader_background',
  'repeat_chorus_full', 'auto_scroll_duration_sec', 'auto_scroll_delay_sec', 'setlist_auto_advance',
  'ui_variant_overrides', 'lyric_card_style', 'lyric_card_aspect', 'app_text_scale_percent',
] as const;
const MERGED = new Set(['per_song_auto_scroll', 'saved_custom_themes', 'recent_searches']);
type StoredValue = boolean | number | string;
function typed(key: string, value: BackupSetting | undefined): StoredValue | undefined {
  if (!value) return undefined;
  const original = (value.kind === 'string' || value.kind === 'number') ? value.sourceUnquoted : undefined;
  if ((BOOLEAN_KEYS as readonly string[]).includes(key)) {
    if (value.kind === 'boolean') return value.value;
    if (original?.toLowerCase() === 'true') return true;
    if (original?.toLowerCase() === 'false') return false;
    return undefined;
  }
  if ((STRING_KEYS as readonly string[]).includes(key)) return value.kind === 'string' && original === undefined ? value.value : undefined;
  if ((INTEGER_KEYS as readonly string[]).includes(key)) {
    const token = original ?? (value.kind === 'number' ? value.raw : null);
    const parsed = token === null ? null : parseKotlinLong(token);
    if (parsed !== null && parsed >= -2147483648n && parsed <= 2147483647n) return Number(parsed);
  }
  return undefined;
}
export function restore(current: StoredSettings, incoming: ReadonlyMap<string, BackupSetting>): { settings: StoredSettings; count: number } {
  const allKeys = [...BOOLEAN_KEYS, ...INTEGER_KEYS, ...STRING_KEYS];
  const recognized = allKeys.map((key) => [key, typed(key, incoming.get(key))] as const)
    .filter((entry): entry is readonly [typeof allKeys[number], StoredValue] => entry[1] !== undefined);
  if (!recognized.length) return { settings: { ...current }, count: 0 };
  const result: Record<string, StoredValue> = { ...current };
  for (const key of RESETTABLE) delete result[key];
  for (const [key, value] of recognized) {
    if (!MERGED.has(key)) { result[key] = value; continue; }
    const phone = current[key];
    if (key === 'per_song_auto_scroll') {
      const phoneMap = parsePerSongDurations(typeof phone === 'string' ? phone : null);
      const backupMap = parsePerSongDurations(value as string);
      const merged = new Map([...backupMap].filter(([song]) => !phoneMap.has(song)));
      for (const [song, seconds] of phoneMap) merged.set(song, seconds);
      result[key] = serializePerSongDurations(merged);
    } else if (key === 'saved_custom_themes') {
      const all = [...parseSavedThemes(typeof phone === 'string' ? phone : null), ...parseSavedThemes(value as string)];
      const seen = new Set<string>();
      result[key] = serializeSavedThemes(all.filter((theme) => {
        const name = trimKotlin(theme.name).toLowerCase();
        if (seen.has(name)) return false;
        seen.add(name); return true;
      }).slice(0, MAX_SAVED_THEMES));
    } else {
      const all = [...(typeof phone === 'string' ? phone.split('\n') : []), ...(value as string).split('\n')];
      result[key] = [...new Set(all.filter((query) => !!trimKotlin(query)))].slice(0, 10).join('\n');
    }
  }
  return { settings: result as StoredSettings, count: recognized.length };
}
