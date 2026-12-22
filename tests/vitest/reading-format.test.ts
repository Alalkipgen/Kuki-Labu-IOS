import { describe, expect, it } from 'vitest';
import { acceptsTextSizeInput, lineSpacing, parseTextSize } from '../../src/domain/readingFormat';

describe('reading format', () => {
  it('uses Android Float32 rounding for line spacing', () => {
    expect(lineSpacing(1.25)).toBe('1.3'); expect(lineSpacing(1.24)).toBe('1.2');
    expect(() => lineSpacing(NaN)).toThrow();
  });
  it('accepts only ASCII digits in the input field', () => {
    expect(acceptsTextSizeInput('')).toBe(true); expect(acceptsTextSizeInput('42')).toBe(true);
    expect(acceptsTextSizeInput('١٤')).toBe(false);
    expect(acceptsTextSizeInput('2\n')).toBe(false);
  });
  it('parses Kotlin signed decimal digits and bounds', () => {
    expect(parseTextSize(' +٢0 ', 14, 40)).toBe(20); expect(parseTextSize('２１', 14, 40)).toBe(21);
    expect(parseTextSize('999999999999', 0, 40)).toBeNull(); expect(parseTextSize('20.0', 0, 40)).toBeNull();
  });
});
