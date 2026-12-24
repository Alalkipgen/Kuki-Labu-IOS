// Android's FontPreset (SettingsStore.kt) in its order; each preset's files are its lowercase name.
export const FONT_PRESETS = ['INTER', 'PLUS_JAKARTA_SANS', 'DM_SANS', 'ROBOTO', 'POPPINS', 'LORA',
  'MERRIWEATHER', 'PLAYFAIR_DISPLAY', 'LEXEND', 'JETBRAINS_MONO', 'MANROPE', 'SPACE_GROTESK', 'OUTFIT',
  'NUNITO', 'MONTSERRAT', 'OPEN_SANS', 'SOURCE_SERIF_4', 'LIBRE_BASKERVILLE', 'FRAUNCES', 'IBM_PLEX_SANS'] as const;
export type FontPreset = (typeof FONT_PRESETS)[number];
export const FONT_WEIGHTS = [['regular', '400'], ['medium', '500'], ['semibold', '600'], ['bold', '700']] as const;

// Android's FontPreset.fromStored, old names included. The stored value is never rewritten.
export function fontPreset(raw: unknown): FontPreset {
  if (raw === 'SERIF') return 'LORA';
  if (raw === 'SYSTEM_SANS') return 'ROBOTO';
  return FONT_PRESETS.find((preset) => preset === raw) ?? 'INTER';
}
