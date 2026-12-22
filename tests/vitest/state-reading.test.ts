import { describe, expect, it } from 'vitest';
import type { HymnEntry } from '../../src/models/hymn.ts';
import { reading } from '../../src/state/reading.ts';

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
  it('retains an absent chorus', () => expect(reading(entry(null)).chorus).toBeNull());
});
