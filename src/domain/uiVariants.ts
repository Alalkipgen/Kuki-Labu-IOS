// UI variants: Android settings codec, names, defaults and saved-theme behavior (W-4).
import { parseKotlinJson, type KotlinJson } from './kotlinJson.ts';
import { parseKotlinLong } from './kotlinInteger.ts';
import { trimKotlin } from './normalize.ts';
import { sameIgnoreCase } from './recentSearches.ts';

type Value = string | number | boolean | null;
interface Field { json: string; default: Value; values: string[] | null; kind: string }
const fields: Record<string, Field> = {
  "cardStyle": {"json": "cardStyle","default": null,"values": ["GLASS","CLAY","BRUTAL","GRADIENT_GLOW","EDITORIAL_FLAT","CYBER_CUT","STANDARD"],"kind": "enum"},
  "cardBorderWeight": {"json": "cardBorderWeight","default": null,"values": ["NONE","HAIRLINE","BOLD"],"kind": "enum"},
  "sliderStyle": {"json": "sliderStyle","default": "SLIM_MINIMAL","values": ["SLIM_MINIMAL","CAPSULE_FILL","STEPPED_TICKS","NEON_GLOW","CHUNKY_RETRO"],"kind": "enum"},
  "cornerRadius": {"json": "cornerRadius","default": null,"values": ["SHARP","SOFT","PILL"],"kind": "enum"},
  "glassBlurDp": {"json": "glassBlurDp","default": null,"values": null,"kind": "int"},
  "accentColor": {"json": "accentColor","default": null,"values": ["BLUE","TEAL","VIOLET","CORAL","GOLD","EMERALD","ROSE","CYAN","MONO"],"kind": "enum"},
  "iconPack": {"json": "iconPack","default": "ROUNDED","values": ["ROUNDED","OUTLINED","FILLED","SHARP","WORSHIP_CLASSIC","PLAYFUL_POP"],"kind": "enum"},
  "badgeStyle": {"json": "badgeStyle","default": null,"values": ["PILL_FILLED","OUTLINE_RING","MONOSPACE_TAG","TYPO_ONLY"],"kind": "enum"},
  "listDensity": {"json": "listDensity","default": "BALANCED","values": ["COMPACT","BALANCED","COZY"],"kind": "enum"},
  "dockStyle": {"json": "dockStyle","default": null,"values": ["GLASS_PILL","STANDARD_PILL","ICON_ONLY","FLAT_EDITORIAL"],"kind": "enum"},
  "readerLayout": {"json": "readerLayout","default": "CARDED","values": ["CARDED","BOOK_PAGE","CENTERED","SPOTIFY_FULL","APPLE_GLOW","SPLIT_CARDS","MINIMAL_ZEN","EDITORIAL_DROP","STAGE_PRO","MANUSCRIPT"],"kind": "enum"},
  "lyricsHeaderStyle": {"json": "lyricsHeaderStyle","default": "COMPACT","values": ["COMPACT","COMFORTABLE","CLASSIC"],"kind": "enum"},
  "lyricsVerseStyle": {"json": "lyricsVerseStyle","default": "INLINE","values": ["INLINE","DROP","LABEL"],"kind": "enum"},
  "lyricsChorusStyle": {"json": "lyricsChorusStyle","default": "BAND","values": ["BAND","BRACKET","CARD"],"kind": "enum"},
  "lyricsTitleStyle": {"json": "lyricsTitleStyle","default": "EDITORIAL_CLEAN","values": ["EDITORIAL_CLEAN","GRADIENT_BANNER","ACCENT_LEFT_BAR","CENTERED_CLASSIC"],"kind": "enum"},
  "lyricsNumberStyle": {"json": "lyricsNumberStyle","default": "GLASS_PILL","values": ["GLASS_PILL","SOLID_ACCENT","SWISS_MONO","MINIMAL_SLASH"],"kind": "enum"},
  "lyricsSolfaStyle": {"json": "lyricsSolfaStyle","default": "RIGHT_WHISPER","values": ["RIGHT_WHISPER","DARK_MICRO_CHIP","CENTERED_QUOTE","LEFT_MONO_BAR"],"kind": "enum"},
  "lyricsPlayerDockStyle": {"json": "lyricsPlayerDockStyle","default": "FLOATING_GLASS","values": ["FLOATING_GLASS","SPLIT_THREE_POD","NEO_BRUTAL","FRAMELESS_MINIMAL"],"kind": "enum"},
  "playButtonStyle": {"json": "playButtonStyle","default": "SPOTIFY_CIRCLE","values": ["SPOTIFY_CIRCLE","APPLE_GLASS_ORB","SQUIRCLE_STUDIO","NEON_VINYL"],"kind": "enum"},
  "showHymnOfDay": {"json": "hymnOfDayOnHome","default": false,"values": null,"kind": "boolean"},
  "showContinueCard": {"json": "showRecentlyViewed","default": true,"values": null,"kind": "boolean"},
  "hymnListLayout": {"json": "hymnListLayout","default": "ONE_PANEL","values": ["ONE_PANEL","SEPARATE_CARDS"],"kind": "enum"},
  "bookBarStyle": {"json": "bookBarStyle","default": "BAR","values": ["BAR","PILLS"],"kind": "enum"},
  "bookBarHeight": {"json": "bookBarHeight","default": "REGULAR","values": ["REGULAR","COMPACT"],"kind": "enum"},
  "navButtonStyle": {"json": "navButtonStyle","default": "SOFT_DISC","values": ["SOFT_DISC","GHOST","TONAL_SQUIRCLE","ACCENT_RING"],"kind": "enum"},
  "autoScrollButtons": {"json": "autoScrollButtons","default": "PLUS_MINUS","values": ["PLUS_MINUS","SKIP"],"kind": "enum"}
} as Record<string, Field>;
export type UiVariantOverrides = Record<string, Value>;
export interface SavedCustomTheme { id: string; name: string; baseStyleName: string; overrides: UiVariantOverrides }
export const MAX_SAVED_THEMES = 12;
// An option field's names, in Android's order (the Customizer's tiles).
export const variantChoices = (key: string): readonly string[] => fields[key]?.values ?? [];
export const defaults = (): UiVariantOverrides => Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.default]));
function decode(node: KotlinJson): UiVariantOverrides {
  if (node.kind !== 'object') throw new TypeError('Expected variant object');
  const result = defaults();
  for (const [key, field] of Object.entries(fields)) {
    const value = node.entries.get(field.json);
    if (!value || (value.kind === 'primitive' && !value.quoted && value.raw === 'null')) continue;
    if (value.kind !== 'primitive') throw new TypeError('Expected variant primitive');
    if (field.kind === 'enum') {
      if (!value.quoted) throw new TypeError('Expected variant name');
      if (field.values?.includes(value.text)) result[key] = value.text;
    } else if (field.kind === 'boolean') {
      const lower = value.text.toLowerCase();
      if (lower !== 'true' && lower !== 'false') throw new TypeError('Expected boolean');
      result[key] = lower === 'true';
    } else if (field.kind === 'int') {
      const parsed = parseKotlinLong(value.text);
      if (parsed === null || parsed < -2147483648n || parsed > 2147483647n) throw new TypeError('Expected integer');
      result[key] = Number(parsed);
    } else throw new TypeError('Unexpected field');
  }
  return result;
}
function encode(value: UiVariantOverrides): Record<string, Value> {
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [field.json, value[key] ?? field.default]));
}
export function parseOverrides(raw: string | null): UiVariantOverrides {
  if (raw === null || !trimKotlin(raw)) return defaults();
  try { return decode(parseKotlinJson(raw)); } catch { return defaults(); }
}
export function serializeOverrides(value: UiVariantOverrides): string { return JSON.stringify(encode(value)); }
function readString(node: KotlinJson | undefined): string {
  if (!node || node.kind !== 'primitive' || !node.quoted) throw new TypeError('Expected string');
  return node.text;
}
export function parseSavedThemes(raw: string | null): SavedCustomTheme[] {
  if (raw === null || !trimKotlin(raw)) return [];
  try {
    const parsed = parseKotlinJson(raw);
    if (parsed.kind !== 'array') throw new TypeError('Expected theme array');
    return parsed.items.map((item) => {
      if (item.kind !== 'object') throw new TypeError('Expected theme');
      const overrides = item.entries.get('overrides');
      if (!overrides) throw new TypeError('Missing overrides');
      return { id: readString(item.entries.get('id')), name: readString(item.entries.get('name')),
        baseStyleName: readString(item.entries.get('baseStyleName')), overrides: decode(overrides) };
    });
  } catch { return []; }
}
export function serializeSavedThemes(themes: readonly SavedCustomTheme[]): string {
  return JSON.stringify(themes.map(({ id, name, baseStyleName, overrides }) => ({ id, name, baseStyleName, overrides: encode(overrides) })));
}
const same = (left: UiVariantOverrides, right: UiVariantOverrides): boolean => Object.keys(fields).every((key) => left[key] === right[key]);
export function hasCustomizations(value: UiVariantOverrides): boolean { return !same(value, defaults()); }
export function hasThemeCustomizations(value: UiVariantOverrides): boolean {
  const copy = { ...value }, base = defaults();
  for (const key of ['lyricsHeaderStyle', 'lyricsVerseStyle', 'lyricsChorusStyle', 'showHymnOfDay', 'showContinueCard', 'lyricsTitleStyle', 'lyricsSolfaStyle']) copy[key] = base[key];
  return hasCustomizations(copy);
}
export function readerChoicesOnly(value: UiVariantOverrides): UiVariantOverrides {
  const result = defaults();
  for (const key of ['lyricsHeaderStyle', 'lyricsVerseStyle', 'lyricsChorusStyle', 'showHymnOfDay', 'showContinueCard']) result[key] = value[key];
  return result;
}
export function keptAcrossPresets(value: UiVariantOverrides): UiVariantOverrides {
  const result = readerChoicesOnly(value);
  for (const key of ['listDensity', 'hymnListLayout', 'bookBarStyle', 'bookBarHeight']) result[key] = value[key];
  return result;
}
export function addTheme(existing: readonly SavedCustomTheme[], name: string, baseStyleName: string, overrides: UiVariantOverrides, id: string): SavedCustomTheme[] {
  const trimmed = trimKotlin(name).slice(0, 28);
  return trimmed ? [{ id, name: trimmed, baseStyleName, overrides }, ...existing.filter((theme) => !sameIgnoreCase(theme.name, trimmed))].slice(0, MAX_SAVED_THEMES) : [...existing];
}
export const deleteTheme = (existing: readonly SavedCustomTheme[], id: string): SavedCustomTheme[] => existing.filter((theme) => theme.id !== id);
