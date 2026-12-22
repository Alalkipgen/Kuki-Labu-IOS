// Pack content: decoding and index text follow Android's PackModels.kt and PackImporter.kt.
import { describe, expect, it } from 'vitest';
import { parsePack, searchBodyText } from '../../src/domain/packContent.ts';

const song = { id: 'a', work: { title: 'Mivra', writer: { name: 'Quorin', alsoKnownAs: ['Tessaly'] }, composer: { name: 'Ulma' } },
  title: 'Mivra', firstLine: 'Mivra plim', verses: [['{Mivra plim', 'vorn qasta (3)} (2)']], chorus: ['hesta (2) runo'], source: 'synthetic' };
const parse = (change: object) => parsePack(JSON.stringify({ dataVersion: 1, songs: [{ ...song, ...change }] }));

describe('decoding', () => {
  it('fills Kotlin defaults and ignores unknown keys', () => {
    expect(parse({ extra: [1] })).toMatchObject({ contentHash: null, packMode: null, normalization: {}, books: [],
      songs: [{ status: 'active', proofread: 0, chorusAfterEachVerse: false, solfa: null, chords: null,
        work: { tune: null, topics: [], composer: { name: 'Ulma', alsoKnownAs: [] } } }] });
  });
  it.each([{ title: null }, { title: 7 }, { verses: ['flat'] }, { proofread: 2147483648 }, { chorusAfterEachVerse: 'yes' },
    { status: null }, { work: undefined }])('rejects %j', (change) => {
    expect(parse(change)).toBeNull();
  });
  it('rejects text that is not a pack object', () => {
    for (const text of ['', '[]', '{"songs":[]}', '{"dataVersion":1,}']) expect(parsePack(text)).toBeNull();
  });
});

describe('index text', () => {
  it('joins title, first line, lines without repeat marks, then people with aliases', () => {
    expect(searchBodyText(parse({})!.songs[0]))
      .toBe('Mivra\nMivra plim\nMivra plim\nvorn qasta\nhesta runo\nQuorin Tessaly Ulma');
  });
});
