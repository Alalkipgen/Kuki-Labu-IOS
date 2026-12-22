// Settings model: Android backup keys and defaults, without Android-internal pack state (W-4).
export const BOOLEAN_KEYS = ['keep_screen_on', 'haptics_enabled', 'show_solfa', 'show_chords', 'repeat_chorus_full', 'setlist_auto_advance', 'favourites_tip_dismissed'] as const;
export const INTEGER_KEYS = ['reader_text_step', 'reader_custom_text_size_sp', 'reader_line_height_step', 'reader_background', 'auto_scroll_duration_sec', 'auto_scroll_delay_sec', 'app_text_scale_percent'] as const;
export const STRING_KEYS = ['ui_style', 'theme', 'font_preset', 'per_song_auto_scroll', 'ui_variant_overrides', 'lyric_card_style', 'lyric_card_aspect', 'saved_custom_themes', 'recent_searches'] as const;
export type BooleanKey = typeof BOOLEAN_KEYS[number];
export type IntegerKey = typeof INTEGER_KEYS[number];
export type StringKey = typeof STRING_KEYS[number];
export type StoredSettings = Partial<Record<BooleanKey, boolean> & Record<IntegerKey, number> & Record<StringKey, string>>;
// Nullable keys have no persisted value by default; their consumer interprets absence.
export const DEFAULT_SETTINGS: Readonly<Record<BooleanKey, boolean> & Record<IntegerKey, number | null> & Record<StringKey, string | null>> = {
  keep_screen_on: true, haptics_enabled: true, show_solfa: true, show_chords: true,
  repeat_chorus_full: true, setlist_auto_advance: false, favourites_tip_dismissed: false,
  reader_text_step: 0, reader_custom_text_size_sp: null, reader_line_height_step: 1,
  reader_background: 0, auto_scroll_duration_sec: 150, auto_scroll_delay_sec: 0, app_text_scale_percent: 100,
  ui_style: 'LIQUID_GLASS', theme: 'SYSTEM', font_preset: 'INTER', per_song_auto_scroll: null,
  ui_variant_overrides: null, lyric_card_style: null, lyric_card_aspect: null, saved_custom_themes: null, recent_searches: null,
};
export const APP_TEXT_SCALES = [80, 90, 100, 115, 130] as const;
export function appTextScaleFromStored(value: number | null | undefined): number {
  return value !== null && value !== undefined && (APP_TEXT_SCALES as readonly number[]).includes(value) ? value : 100;
}
export function effectiveReaderTextSize(stepSizes: readonly number[], step: number, custom: number | null): number {
  if (custom !== null) return Math.max(10, Math.min(40, custom));
  if (!stepSizes.length) throw new RangeError('Reader text sizes must not be empty');
  return stepSizes[Math.max(0, Math.min(stepSizes.length - 1, step))];
}
