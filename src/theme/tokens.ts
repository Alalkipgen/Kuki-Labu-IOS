// Theme tokens: Android's look resolution (Theme.kt, PresetPick.kt, SettingsStore.kt) on iPhone.
import { styleTokens } from './tokens.gen.ts';

export type UiStyle = keyof typeof styleTokens;
export const UI_STYLES = Object.keys(styleTokens) as UiStyle[];
export const THEME_CHOICES = ['SYSTEM', 'LIGHT', 'DARK', 'SEPIA', 'MIDNIGHT_INDIGO', 'FOREST_SAGE', 'WARM_SUNSET',
  'LOFI_LAVENDER', 'DYNAMIC'] as const;
export type ThemeChoice = typeof THEME_CHOICES[number];

// An unknown or missing stored name falls back as on Android; the stored value is never rewritten.
export const parseUiStyle = (stored: string | null | undefined): UiStyle =>
  UI_STYLES.find((name) => name === stored) ?? 'LIQUID_GLASS';
export const parseThemeChoice = (stored: string | null | undefined): ThemeChoice =>
  THEME_CHOICES.find((name) => name === stored) ?? 'SYSTEM';

// DYNAMIC comes from the Android wallpaper: unavailable here, drawn as SYSTEM, kept for backups.
// The look is mirrored here for the first paint only (the inline boot script in index.html);
// IndexedDB stays the truth (docs/ARCHITECTURE.md §6).
export const LOOK_STORAGE_KEYS = Object.freeze({ style: 'kl.ui_style', theme: 'kl.theme' });

export const isThemeAvailable = (theme: ThemeChoice): boolean => theme !== 'DYNAMIC';

// Android's baseStyleFor gives a style the same tokens for every theme and either system mode.
export function resolveLook(storedStyle: string | null | undefined, storedTheme: string | null | undefined) {
  const style = parseUiStyle(storedStyle);
  const theme = parseThemeChoice(storedTheme);
  return { style, theme, drawnTheme: isThemeAvailable(theme) ? theme : 'SYSTEM' as const, tokens: styleTokens[style] };
}

// CSS reads eight-digit hex as #RRGGBBAA, so Android's #AARRGGBB is converted to rgba().
export function cssColor(argb: string): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(argb);
  if (!match) throw new RangeError('Expected #AARRGGBB');
  const [alpha, red, green, blue] = match.slice(1).map((part) => parseInt(part, 16));
  return `rgba(${red}, ${green}, ${blue}, ${Math.round(alpha / 255 * 1000) / 1000})`;
}
