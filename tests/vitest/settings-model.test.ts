import { readerBackground } from '../../src/models/readerBackground.ts';
import { describe, expect, it } from 'vitest';
import { APP_TEXT_SCALES, BOOLEAN_KEYS, DEFAULT_SETTINGS, INTEGER_KEYS, STRING_KEYS, appTextScaleFromStored, effectiveReaderTextSize } from '../../src/models/settings';
describe('settings model', () => {
  it('has exactly the Android-backed key set and no Android internal keys', () => {
    const keys = [...BOOLEAN_KEYS, ...INTEGER_KEYS, ...STRING_KEYS];
    expect(keys).toHaveLength(23); expect(new Set(keys).size).toBe(23);
    expect(Object.keys(DEFAULT_SETTINGS).sort()).toEqual(keys.sort());
    expect(DEFAULT_SETTINGS.font_preset).toBe('INTER');
  });
  it('matches Android text size and scale defaults', () => {
    expect(effectiveReaderTextSize([16, 18, 20], -1, null)).toBe(16);
    expect(effectiveReaderTextSize([16], 0, 45)).toBe(40);
    expect(appTextScaleFromStored(77)).toBe(100); expect(APP_TEXT_SCALES).toContain(115);
  });
});

describe('reader backgrounds', () => {
  it('matches Android page colors and clamps stored choices', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => readerBackground(n)?.canvas ?? null)).toEqual(
      [null, '#E0F2FE', '#EDE9FE', '#FEF3C7', '#DCFCE7', '#0F172A']);
    expect(readerBackground(2)?.accent).toBe('#0B50DA');
    expect(readerBackground(5)?.text).toBe('#F8FAFC');
    expect(readerBackground(-1)).toBeNull();
    expect(readerBackground(99)?.canvas).toBe('#0F172A');
    expect(readerBackground('5')).toBeNull();
  });
});
