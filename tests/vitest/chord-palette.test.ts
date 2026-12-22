import { describe, expect, it } from 'vitest';
import { display, inKey, numerals, scale, signature, tonic, withBass, withEnding } from '../../src/domain/chordPalette';
describe('chord palette', () => {
  it('follows Android major and minor scale spellings', () => {
    expect(scale('C')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(inKey('Am')).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'E', 'F', 'G']);
    expect(numerals('invalid')).toEqual([]);
  });
  it('matches Android spelling for flat and sharp keys', () => {
    expect(scale('Cb')).toEqual(['Cb', 'Db', 'Eb', 'Fb', 'Gb', 'Ab', 'Bb']);
    expect(signature('Cb')).toBe(-7); expect(signature('G#m')).toBe(5);
    expect(tonic('G#m')).toBe('G#m'); expect(tonic('H')).toBeNull();
  });
  it('formats accidental and root operations', () => {
    expect(display('Bbmaj7')).toBe('B♭maj7'); expect(withEnding('Am', '7')).toBe('A7');
    expect(withBass('Am/G', 'C7')).toBe('Am/C');
  });
});
