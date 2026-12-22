import { describe, expect, it } from 'vitest';
import { fullHymn, hymn, section, sections } from '../../src/domain/shareText';
const e = { number: 1, text: { title: 'Sample', verses: [['alpha'], ['beta']], chorus: ['gamma'], chorusAfterEachVerse: true } };
describe('share text', () => {
  it('formats synthetic stanzas and repeated chorus in Android order', () => {
    expect(hymn(e)).toBe('1. Sample\n\nalpha');
    expect(fullHymn(e, 'Refrain')).toBe('1. Sample\n\n1\nalpha\n\nRefrain\ngamma\n\n2\nbeta\n\nRefrain\ngamma');
    expect(sections(e).map((s) => s.verse)).toEqual([1, null, 2]);
  });
  it('omits blank labels and preserves text otherwise', () => {
    expect(section(e, '  ', null, ['alpha'])).toBe('1. Sample\n\nalpha');
  });
});
