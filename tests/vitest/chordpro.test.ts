import { describe, expect, it } from 'vitest';
import { forHymn, isChord, isKey, parse, words } from '../../src/domain/chordPro';

describe('ChordPro domain', () => {
  it('requires a complete valid token', () => {
    expect(isChord('D/F#')).toBe(true); expect(isChord('C\n')).toBe(false);
    expect(isKey('F#m')).toBe(true); expect(isKey('C7')).toBe(false);
  });
  it('uses UTF-16 positions and rejects invalid brackets', () => {
    expect(parse('😀[C]qux')).toEqual({ text: '😀qux', marks: [{ index: 2, chord: 'C' }] });
    expect(parse('qux [H]')).toBeNull(); expect(parse('qux]')).toBeNull();
  });
  it('combines marks, preserves word spaces, and supports a trailing chord', () => {
    expect(words(parse('[C][G]qux  zor[F]')!)).toEqual([[{ chord: 'C G', text: 'qux  ' }], [{ chord: null, text: 'zor' }, { chord: 'F', text: '' }]]);
  });
  it('refuses misaligned lyrics and accepts matching synthetic lines', () => {
    expect(forHymn([['qux']], [['[C]zor']], null, null)).toBeNull();
    expect(forHymn([['qux']], [['[C]qux']], null, null)?.verses[0][0].marks[0].chord).toBe('C');
    expect(forHymn([['qux']], [['[C]qux']], null, ['[G]zor'])).toBeNull();
  });
});
