import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as normalize from '../src/domain/normalize.ts';
import * as jump from '../src/domain/numberJump.ts';
import * as shortName from '../src/domain/bookShortName.ts';
import * as barLabels from '../src/domain/barLabels.ts';
import * as bookOrder from '../src/domain/bookOrder.ts';
import * as repeat from '../src/domain/repeatMarks.ts';
import * as searchRank from '../src/domain/searchRank.ts';
import * as backup from '../src/domain/backup.ts';
import * as setlistShare from '../src/domain/setlistShare.ts';
import * as chordPro from '../src/domain/chordPro.ts';
import * as noSpace from '../src/domain/noSpaceSearch.ts';
import * as pageSwipe from '../src/domain/pageSwipe.ts';
import * as didYouMean from '../src/domain/didYouMean.ts';
import * as historyDays from '../src/domain/historyDays.ts';
import * as readingFormat from '../src/domain/readingFormat.ts';
import * as titleCase from '../src/domain/titleCase.ts';
import * as recentSearches from '../src/domain/recentSearches.ts';
import * as autoScrollMath from '../src/domain/autoScrollMath.ts';
import * as snippet from '../src/domain/snippet.ts';
import * as dailyHymn from '../src/domain/dailyHymn.ts';
import * as setlistOrder from '../src/domain/setlistOrder.ts';
import * as setlistRun from '../src/domain/setlistRun.ts';
import * as shareText from '../src/domain/shareText.ts';
import * as solfaLine from '../src/domain/solfaLine.ts';
import * as entryRows from '../src/domain/entryRows.ts';
import * as searchGroups from '../src/domain/searchGroups.ts';
import * as uiVariants from '../src/domain/uiVariants.ts';
import * as manifestPolicy from '../src/domain/hymnDataManifest.ts';
import * as chordSheet from '../src/domain/chordSheet.ts';
import * as chordPalette from '../src/domain/chordPalette.ts';
import * as theme from '../src/theme/tokens.ts';

// Shared vectors: every upstream case runs; an unknown vector or call fails.
const searchRankCases = {
  looseningTokens: ({ query }) => searchRank.looseningTokens(query),
  lyricText: ({ body, writer }) => searchRank.lyricText(body, writer),
  matchedLyrics: ({ body, query, writer }) => searchRank.matchedLyrics(body, query, writer),
  rank: ({ query, candidates }) => searchRank.rank(candidates.map((c) => ({
    summary: { id: c.id, bookId: c.bookId, number: c.number, title: c.title, firstLine: c.first },
    normalizedTitle: c.title, normalizedFirstLine: c.first, normalizedWriter: c.writer,
    matchedLine: c.matched, ftsScore: c.score,
  })), query).map(({ summary, tier }) => ({ id: summary.id, tier })),
};
const asBook = ({ id, title }) => ({ id, title, edition: null, rightsStatus: 'synthetic', hymnCount: 0 });
const backupContents = (contents) => ({
  ...contents, createdAt: BigInt(contents.createdAt),
  favourites: contents.favourites.map((row) => ({ ...row, addedAt: BigInt(row.addedAt) })),
  history: contents.history.map((row) => ({ ...row, viewedAt: BigInt(row.viewedAt) })),
  setlists: contents.setlists.map((row) => ({ ...row, createdAt: BigInt(row.createdAt) })),
  chords: contents.chords.map((row) => ({ ...row, updatedAt: BigInt(row.updatedAt) })),
  collections: contents.collections.map((row) => ({ ...row, createdAt: BigInt(row.createdAt) })),
  settings: new Map(Object.entries(contents.settings).map(([key, value]) => [key,
    value === null ? { kind: 'null' } : typeof value === 'number' ? { kind: 'number', raw: String(value) } : { kind: typeof value, value }])),
});
const shareEntry = (input) => ({ number: input.number, text: { title: input.title, verses: input.verses,
  chorus: input.chorus, chorusAfterEachVerse: input.repeatChorus } });
const variantFromJson = (v) => uiVariants.parseOverrides(JSON.stringify(v));
const variantToJson = (v) => JSON.parse(uiVariants.serializeOverrides(v));
const themeFromJson = (t) => ({ ...t, overrides: variantFromJson(t.overrides) });
const themeToJson = (t) => ({ ...t, overrides: variantToJson(t.overrides) });
// Manifest policy vectors: Android's release base is injected only in tests; web fetches stay same-origin.
const androidReleases = 'https://github.com/Alalkipgen/Kuki-Labu-hymns/releases';
const runners = {
  'chord-palette.json': {
    keyInfo: ({ key }) => ({ scale: chordPalette.scale(key), chords: chordPalette.inKey(key),
      numerals: chordPalette.numerals(key), tonic: chordPalette.tonic(key),
      signature: chordPalette.signature(key), display: chordPalette.display(key) }),
    chordInfo: ({ chord, ending, bass }) => ({ root: chordPalette.root(chord),
      display: chordPalette.display(chord), withEnding: chordPalette.withEnding(chord, ending),
      withBass: chordPalette.withBass(chord, bass) }),
    endings: () => chordPalette.endings,
  },
  'chord-sheet.json': {
    keyFromSolfa: ({ raw }) => chordSheet.keyFromSolfa(raw),
    words: ({ text }) => chordSheet.words(text).map(({ text: word, at, span }) =>
      ({ text: word, at, spanStart: span[0], spanEndInclusive: span[1] })),
    fileName: ({ number, title }) => chordSheet.fileName(number, title),
    blankAndWrite: ({ key, title, verses, chorus }) => {
      const hymn = chordSheet.blank(verses, chorus);
      return { hymn, hasChords: chordSheet.hasChords(hymn), text: chordSheet.write(key, hymn, title) };
    },
    readAndOutOfDate: ({ text, verses, chorus }) => ({ parsed: text === null ? null : chordSheet.read(text, verses, chorus),
      outOfDate: chordSheet.outOfDate(text, verses, chorus) }),
    withChord: ({ hymn, verse, line, wordIndex, chord }) => {
      const original = verse < 0 ? hymn.chorus[line] : hymn.verses[verse][line];
      const word = chordSheet.words(original.text)[wordIndex];
      const updated = chordSheet.withChord(hymn, verse, line, word, chord);
      const edited = verse < 0 ? updated.chorus[line] : updated.verses[verse][line];
      return { hymn: updated, lineText: chordSheet.lineText(edited), hasChords: chordSheet.hasChords(updated),
        originalChordOver: chordSheet.chordOver(original, word) };
    },
  },
  'manifest-policy.json': {
    check: ({ manifest, channel, keyId, installedDataVersion, installedContentHash, appVersionCode }) => {
      const normalized = { books: [], minAppVersionCode: 0, publishedAt: null, ...manifest };
      const result = manifestPolicy.check(normalized, channel, keyId, installedDataVersion, installedContentHash, appVersionCode);
      return result.kind === 'available' ? { ...result, manifest, packUrl: androidReleases + manifestPolicy.packReleasePath(normalized) }
        : result.kind === 'needsAppUpdate' ? { ...result, manifest } : result;
    },
    packProblem: ({ manifest, books, rights, songCount }) =>
      manifestPolicy.packProblem(manifest, books.map(({ id, hymns }) => [id, hymns]), rights, songCount),
    urls: ({ channel }) => {
      const paths = manifestPolicy.releasePaths(channel);
      return { manifest: paths.manifest === null ? null : androidReleases + paths.manifest,
        signature: paths.signature === null ? null : androidReleases + paths.signature };
    },
  },
  'ui-variants.json': {
    parseOverrides: ({ raw }) => {
      const value = uiVariants.parseOverrides(raw);
      return { overrides: variantToJson(value), hasCustomizations: uiVariants.hasCustomizations(value),
        hasThemeCustomizations: uiVariants.hasThemeCustomizations(value),
        readerChoicesOnly: variantToJson(uiVariants.readerChoicesOnly(value)),
        keptAcrossPresets: variantToJson(uiVariants.keptAcrossPresets(value)) };
    },
    parseSavedThemes: ({ raw }) => uiVariants.parseSavedThemes(raw).map(themeToJson),
    addTheme: ({ existing, name, baseStyleName, overrides, id }) =>
      uiVariants.addTheme(existing.map(themeFromJson), name, baseStyleName, variantFromJson(overrides), id).map(themeToJson),
    deleteTheme: ({ existing, id }) => uiVariants.deleteTheme(existing.map(themeFromJson), id).map(themeToJson),
  },
  'search-groups.json': {
    groupOf: ({ tier }) => searchGroups.groupOf(tier),
    of: ({ hits }) => searchGroups.of(hits).map(([group, members]) => ({ group, hits: members })),
    visible: ({ rows, expanded }) => searchGroups.visible(rows, expanded),
  },
  'entry-rows.json': {
    resolve: ({ keys, summaries }) => entryRows.resolve(keys, summaries),
  },
  'solfa-line.json': {
    parse: ({ raw }) => solfaLine.parse(raw),
    display: ({ raw }) => solfaLine.display(raw),
  },
  'share-text.json': {
    hymn: (input) => shareText.hymn(shareEntry(input)),
    fullHymn: (input) => shareText.fullHymn(shareEntry(input), input.label),
    section: (input) => shareText.section(shareEntry(input), input.bookTitle, input.label, input.lines),
    sections: (input) => shareText.sections(shareEntry(input)),
  },
  'setlist-run.json': {
    state: ({ entries, current }) => setlistRun.state(entries, current),
  },
  'setlist-order.json': {
    nextPosition: ({ positions }) => setlistOrder.nextPosition(positions),
    resequenced: ({ count }) => setlistOrder.resequenced(count),
    moved: ({ entries, from, to }) => setlistOrder.moved(entries, from, to),
    reordered: ({ current, wanted }) => setlistOrder.reordered(current, wanted),
    restored: ({ current, item, index }) => setlistOrder.restored(current, item, index),
  },
  'daily-hymn.json': {
    pick: ({ epochDay, entries }) => dailyHymn.pick(BigInt(epochDay), entries),
    stepFor: ({ size }) => Number(dailyHymn.stepFor(BigInt(size))),
  },
  'snippet.json': {
    find: ({ lines, query, variants }) => snippet.find(lines, query, variants),
    window: ({ line, spans, lead }) => snippet.windowSnippet(line, spans, lead),
  },
  'auto-scroll-math.json': {
    clampDurationSec: ({ value }) => autoScrollMath.clampDurationSec(value),
    clampDelaySec: ({ value }) => autoScrollMath.clampDelaySec(value),
    snapDurationSec: ({ value }) => autoScrollMath.snapDurationSec(value),
    formatDuration: ({ value }) => autoScrollMath.formatDuration(value),
    pixelsPerSecond: ({ pixels, duration, speed }) => autoScrollMath.pixelsPerSecond(pixels, duration, speed),
    remainingSec: ({ duration, progress }) => autoScrollMath.remainingSec(duration, progress),
    reducedMotionJump: ({ owed, jump }) => autoScrollMath.reducedMotionJump(owed, jump),
    setlistAdvanceHoldSec: ({ viewport, speed }) => autoScrollMath.setlistAdvanceHoldSec(viewport, speed),
    songKey: ({ book, number }) => autoScrollMath.songKey(book, number),
    parsePerSongDurations: ({ raw }) => Object.fromEntries(autoScrollMath.parsePerSongDurations(raw)),
    serializePerSongDurations: ({ values }) => autoScrollMath.serializePerSongDurations(new Map(Object.entries(values))),
  },
  'recent-searches.json': {
    record: ({ current, value }) => recentSearches.record(current, value),
    remove: ({ current, value }) => recentSearches.remove(current, value),
    restore: ({ current, previous }) => recentSearches.restore(current, previous),
  },
  'title-case.json': {
    of: ({ raw }) => titleCase.of(raw),
    display: ({ raw }) => titleCase.display(raw),
  },
  'reading-format.json': {
    lineSpacing: ({ multiplier }) => readingFormat.lineSpacing(multiplier),
    acceptsTextSizeInput: ({ value }) => readingFormat.acceptsTextSizeInput(value),
    parseTextSize: ({ value, low, high }) => readingFormat.parseTextSize(value, low, high),
  },
  'history-days.json': {
    dayOf: ({ viewedAt, today, yesterday }) => historyDays.dayOf(viewedAt, today, yesterday),
    group: ({ items, today, yesterday }) => historyDays.group(items, today, yesterday),
  },
  'did-you-mean.json': {
    suggest: ({ query, vocabulary, variants }) => didYouMean.suggest(query, new Set(vocabulary), variants),
    editDistance: ({ a, b }) => didYouMean.editDistance(a, b),
  },
  'page-swipe.json': {
    follow: ({ offset, delta, canPrev, canNext, width }) => pageSwipe.follow(offset, delta, canPrev, canNext, width),
    settle: ({ offset, velocity, canPrev, canNext, width, flingSpeed }) => pageSwipe.settle(offset, velocity, canPrev, canNext, width, flingSpeed),
  },
  'no-space-search.json': {
    compact: ({ raw }) => noSpace.compact(raw),
    compactQuery: ({ raw }) => noSpace.compactQuery(raw),
    entryOf: ({ lines, variants }) => noSpace.entryOf({ id: 'fixture', bookId: 'fixture', number: 1, title: '', firstLine: '' }, lines, variants).compactLines,
    matches: ({ entries, query, book, exclude }) => noSpace.matches(entries.map((entry) => ({
      summary: { id: entry.id, ...entry.key, title: '', firstLine: '' }, compactLines: entry.compactLines,
    })), query, book, exclude).map(({ summary }) => ({ bookId: summary.bookId, number: summary.number })),
    snippet: ({ lines, query, variants }) => noSpace.snippet(lines, query, variants),
  },
  'chordpro.json': {
    isChord: ({ raw }) => chordPro.isChord(raw),
    isKey: ({ raw }) => chordPro.isKey(raw),
    parse: ({ raw }) => chordPro.parse(raw),
    words: ({ raw }) => { const line = chordPro.parse(raw); assert.ok(line); return chordPro.words(line); },
  },
  'setlist-share.json': {
    encode: ({ name, keys }) => setlistShare.encode(name, keys),
    parse: ({ raw }) => setlistShare.parse(raw),
  },
  'backup.json': {
    encode: ({ contents }) => backup.encode(backupContents(contents)),
    parse: ({ raw }) => {
      const decoded = backup.parse(raw);
      return decoded.kind === 'ok' ? { kind: 'ok', encoded: backup.encode(decoded.contents) } : { kind: decoded.kind };
    },
  },
  'book-order.json': {
    rank: (input) => bookOrder.rank(asBook(input)),
    sorted: ({ books }) => bookOrder.sorted(books.map(asBook)).map(({ id, title }) => ({ id, title })),
  },
  'search-rank.json': searchRankCases,
  'book-short-name.json': { of: ({ id, title }) => shortName.of(id, title) },
  'bar-labels.json': { choose: ({ full, short, selectedIndex, limit }) => barLabels.choose(full, short, selectedIndex, (names) => names.reduce((sum, name) => sum + name.length, 0) <= limit) },
  'number-jump.json': { parse: ({ raw }) => jump.parse(raw) },
  'normalize.json': { text: ({ raw, variants }) => normalize.text(raw, variants), tokens: ({ raw, variants }) => normalize.tokens(raw, variants) },
  'repeat-marks.json': { parse: ({ line }) => repeat.parse(line), strip: ({ line }) => repeat.strip(line), groups: ({ lines }) => repeat.groups(lines), groupParts: ({ lines }) => repeat.groupParts(lines) },
};
// Data vectors: cases point into a shared table instead of naming a call.
const tables = {
  'theme-tokens.json': ({ cases, styles, dynamic }) => {
    assert.equal(dynamic.kind, 'runtime-device-dependent');
    const themes = theme.THEME_CHOICES.filter(theme.isThemeAvailable);
    const expected = Object.keys(styles).flatMap((style) =>
      themes.flatMap((choice) => [false, true].map((dark) => `${style} ${choice} ${dark}`)));
    assert.deepEqual(cases.map((c) => `${c.style} ${c.theme} ${c.systemDark}`).sort(), expected.sort());
    assert.deepEqual(theme.UI_STYLES, Object.keys(styles));
    for (const item of cases) {
      const look = theme.resolveLook(item.style, item.theme);
      assert.deepEqual([look.style, look.theme, look.drawnTheme], [item.style, item.theme, item.theme]);
      assert.deepEqual(look.tokens, styles[item.tokensRef], `theme-tokens.json: ${item.style} ${item.theme}`);
    }
  },
};
const dir = new URL('../upstream/vectors/', import.meta.url);
test('every upstream vector has exactly one runner', () => {
  const files = readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
  assert.deepEqual(files, [...Object.keys(runners), ...Object.keys(tables)].sort());
  for (const file of files) {
    const vector = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.equal(vector.schema, 1); assert.ok(vector.cases.length > 0);
    if (Object.hasOwn(tables, file)) { tables[file](vector); continue; }
    for (const item of vector.cases) {
      assert.ok(Object.hasOwn(runners[file], item.call), `${file}: unknown call ${item.call}`);
      assert.deepEqual(runners[file][item.call](item.input), item.expect, `${file}: ${item.name}`);
    }
  }
});
test('repeat marks: spoken punctuation and group boundary', () => {
  const say = (s) => repeat.spoken(s, (n) => `repeat ${n} times`, 'repeat starts', (n) => `repeat ends, ${n} times`);
  assert.equal(say('qux (2).'), 'qux, repeat 2 times.');
  assert.equal(say('{qux} (3)'), 'repeat starts, qux, repeat ends, 3 times');
});
test('normalize: Kotlin whitespace, digits and UTF-16 handling', () => {
  assert.equal(normalize.text('  A\u00a0B  ²😀٣  ', {}), 'a\u00a0b ٣');
  assert.equal(normalize.text('CH c', { c: 'x', ch: 'q' }), 'q x');
});

test('number jump: Java regex whitespace and complete input', () => {
  assert.deepEqual(jump.parse('\n AB\t0042\r'), { bookCode: 'ab', number: 42 });
  assert.equal(jump.parse('\u00a042'), null);
  assert.equal(jump.parse('AB 42\nextra'), null);
  assert.equal(jump.parse('A 0'), null);
});
