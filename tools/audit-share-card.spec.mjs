// Share-card gate (docs/AUDIT.md, W-122): the built lyric card draws repeat marks as ×n, never as
// written, and its picture exists before the Share tap, so iOS keeps user activation for sharing.
import { expect, test } from '@playwright/test';
import { parse } from '../src/domain/repeatMarks.ts';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from './audit-ui-fixture.mjs';

const compact = (text) => text.replace(/\s+/g, '');
const badge = (times) => formatString('reader_repeat_badge', times);
const onCard = (line) => {
  const read = parse(line);
  const words = read.pieces.map((p) => p.type === 'words' ? p.text : badge(p.times)).join('');
  return compact(words + (read.groupTimes === null ? '' : badge(read.groupTimes)));
};
const stanzasOf = (song) => [...song.verses.map((lines, i) => ({ name: formatString('reader_verse', i + 1), lines })),
  ...(song.chorus ? [{ name: strings.reader_chorus, lines: song.chorus }] : [])];

test('lyric card draws repeat marks and is made before the Share tap', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const inline = (line) => parse(line).pieces.some((p) => p.type === 'repeat');
  const found = rows.entries.map((entry) => ({ ...entry, stanzas: stanzasOf(songs.get(entry.songId)) }))
    .find(({ stanzas }) => {
      const lines = stanzas.flatMap((stanza) => stanza.lines);
      return lines.some(inline) && lines.some((line) => parse(line).groupTimes !== null);
    });
  expect(found, 'fixture hymn with inline and group marks').toBeTruthy();

  await page.addInitScript(() => {
    // What each picture was drawn with, collected until the canvas is encoded.
    const drawn = [];
    Object.assign(window, { cards: [], shares: [], cardsAtTap: -1 });
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (value, ...rest) {
      drawn.push(String(value));
      return fillText.call(this, value, ...rest);
    };
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.cards.push(drawn.splice(0).join(''));
      return toBlob.apply(this, args);
    };
    document.addEventListener('click', () => { window.cardsAtTap = window.cards.length; }, true);
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: (data) => {
      // window.event is set only while the tap's own handlers run.
      window.shares.push({ inTap: window.event?.type === 'click', drawnForTap: window.cards.length === window.cardsAtTap,
        files: (data.files ?? []).map((file) => [file.type, file.size > 0]) });
      return Promise.resolve();
    } });
  });
  await installFixture(page);
  await page.goto(`/reader/${found.bookId}/${found.number}`);
  await page.getByRole('button', { name: strings.reader_more_options }).click();
  await page.getByRole('dialog').getByRole('button', { name: strings.reader_lyric_card }).click();
  const sheet = page.getByRole('dialog', { name: strings.reader_lyric_card });
  const share = sheet.getByRole('button', { name: strings.reader_share_image });
  await expect(share).toBeEnabled();

  for (const { name, lines } of found.stanzas.filter((stanza) => stanza.lines.some((line) => parse(line).hasMarks))) {
    const chip = sheet.getByRole('button', { name, exact: true });
    if (await chip.getAttribute('aria-pressed') !== 'true') {
      const before = await page.evaluate(() => window.cards.length);
      await chip.click();
      await expect.poll(() => page.evaluate(() => window.cards.length), name).toBeGreaterThan(before);
      await expect(share).toBeEnabled();
    }
    const card = compact(await page.evaluate(() => window.cards.at(-1)));
    for (const line of lines) expect(card, `${name}: ${line}`).toContain(onCard(line));
    expect(card, `${name}: marks as written`).not.toMatch(/[{}]|\([2-9]\)/);
  }

  await share.click();
  await expect.poll(() => page.evaluate(() => window.shares)).toEqual([
    { inTap: true, drawnForTap: true, files: [['image/png', true]] },
  ]);
});
