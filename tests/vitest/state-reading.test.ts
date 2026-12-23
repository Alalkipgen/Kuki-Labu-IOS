import { describe, expect, it } from 'vitest';
import type { HymnEntry } from '../../src/models/hymn.ts';
import { foldedChorusPreview, reading } from '../../src/state/reading.ts';
import { readerTypography } from '../../src/models/readingTypography.ts';

const entry = (chorus: string[] | null): HymnEntry => ({ bookId: 'synthetic', number: 2,
  text: { id: 'x', workTitle: '', tune: null, meter: null, scripture: null, topics: [], writer: null,
    composer: null, title: 'ZZORK PLIM', firstLine: 'zzork', verses: [['{zzork', 'plim} (2)']],
    chorus, chorusAfterEachVerse: false, solfa: null, source: 'synthetic', proofread: 1,
    status: 'active', key: null, chords: null, chorusChords: null } });

describe('reader presentation', () => {
  it('preserves source lines and derives Android title and group positions', () => {
    const value = reading(entry(['blaf (3)']));
    expect(value.title).toBe('Zzork Plim');
    expect(value.verses[0].map((line) => [line.source, line.part])).toEqual([['{zzork', 'START'], ['plim} (2)', 'END']]);
    expect(value.chorus?.[0]).toMatchObject({ source: 'blaf (3)', hasMarks: true });
  });
  it('formats optional synthetic tune, meter, scripture and solfa', () => {
    const source = entry(null);
    source.text.tune = 'ZUB'; source.text.meter = '8.8'; source.text.scripture = 'X 1'; source.text.solfa = 'Doh is Bb, la';
    expect(reading(source)).toMatchObject({ meta: 'Tune: ZUB · 8.8 · X 1', solfa: 'Doh is B♭ · la' });
    source.text.solfa = '   ';
    expect(reading(source).solfa).toBeNull();
  });
  it('strips repeat marks and trailing punctuation in folded previews', () => {
    expect(foldedChorusPreview('blaf (3), ')).toBe(' · blaf…');
    expect(foldedChorusPreview('{zorp} (2)')).toBe(' · zorp…');
  });
  it('retains an absent chorus', () => expect(reading(entry(null)).chorus).toBeNull());
});

describe('reader typography', () => {
  it('uses Android sizes, spacing steps and clamped custom sizes', () => {
    expect(readerTypography(null, null, null)).toEqual({ size: 16, lineHeight: 1.5 });
    expect(readerTypography(2, null, 0)).toEqual({ size: 22, lineHeight: 1.3 });
    expect(readerTypography(99, 50, 99)).toEqual({ size: 40, lineHeight: 1.8 });
    expect(readerTypography(-4, 5, -2)).toEqual({ size: 10, lineHeight: 1.3 });
    expect(readerTypography('2', 12.5, '2')).toEqual({ size: 16, lineHeight: 1.5 });
  });
});
