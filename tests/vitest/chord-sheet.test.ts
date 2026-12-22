import { describe, expect, it } from 'vitest';
import { blank, fileName, keyFromSolfa, read, words, write, withChord } from '../../src/domain/chordSheet';
describe('chord sheet', () => {
  it('round trips a synthetic stanza and refuses mismatches', () => {
    const verses = [['alpha beta']], empty = blank(verses, null), word = words('alpha beta')[0];
    const hymn = withChord(empty, 0, 0, word, 'Am'); const text = write('C', hymn, 'Sample');
    expect(read(text, verses, null)).toEqual({ key: 'C', chords: hymn });
    expect(read(text, [['different']], null)).toBeNull();
  });
  it('matches Android Unicode word boundaries before the key hint', () => {
    expect(keyFromSolfa('éDoh is C')).toBeNull();
    expect(keyFromSolfa('𐐀Doh is C')).toBeNull();
    expect(keyFromSolfa('a\u0301Doh is C')).toBeNull();
    expect(keyFromSolfa('!\u0301Doh is C')).toBe('C');
    expect(keyFromSolfa('éDoh is C; Doh is D')).toBe('D');
  });
  it('does not strip repeat-like text inside a Unicode word', () => {
    const sheet = '{start_of_verse}\né2x\n{end_of_verse}';
    expect(read(sheet, [['é']], null)).toBeNull();
    expect(read(sheet, [['é2x']], null)).not.toBeNull();
  });
  it('normalizes keys and filenames', () => {
    expect(keyFromSolfa('Doh is B♭')).toBe('Bb'); expect(fileName(1, 'A/? sample')).toBe('1 A sample.cho');
  });
});
