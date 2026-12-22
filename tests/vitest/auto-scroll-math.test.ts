import { describe, expect, it } from 'vitest';
import { clampDurationSec, parsePerSongDurations, pixelsPerSecond, remainingSec, serializePerSongDurations, songKey } from '../../src/domain/autoScrollMath';
describe('auto-scroll math', () => {
  it('clamps and uses Float32 timing', () => {
    expect(clampDurationSec(5)).toBe(30); expect(pixelsPerSecond(1500, 150, 1)).toBe(10);
    expect(remainingSec(150, 0.5)).toBe(75);
  });
  it('retains book-number keys and Android insertion order', () => {
    const result = parsePerSongDurations('alpha:1=45\nbeta:1=999\nalpha:1=61');
    expect(songKey('alpha', 1)).toBe('alpha:1');
    expect(serializePerSongDurations(result)).toBe('alpha:1=61\nbeta:1=600');
  });
});
