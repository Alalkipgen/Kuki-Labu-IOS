import { effectiveReaderTextSize } from './settings.ts';

// Theme.kt reader steps and SettingsStore bounds; lyric size is independent of app text scale.
const READER_SIZES = [16, 19, 22, 26, 30, 34] as const;
const READER_SPACING = [1.3, 1.5, 1.8] as const;
export interface ReaderTypography { size: number; lineHeight: number }
export function readerTypography(step: unknown, custom: unknown, spacing: unknown): ReaderTypography {
  const integer = (value: unknown, fallback: number) => typeof value === 'number' && Number.isInteger(value) ? value : fallback;
  const selected = Math.max(0, Math.min(READER_SPACING.length - 1, integer(spacing, 1)));
  const size = effectiveReaderTextSize(READER_SIZES, integer(step, 0), typeof custom === 'number' && Number.isInteger(custom) ? custom : null);
  return { size, lineHeight: READER_SPACING[selected] };
}
