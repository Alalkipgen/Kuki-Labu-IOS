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
