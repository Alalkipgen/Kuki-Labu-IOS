// Reader gate (docs/AUDIT.md, W-65): the built reader draws repeat marks as ×n pills with a bar
// beside a repeated group, and reads them in words to VoiceOver.
import { expect, test } from '@playwright/test';
import { groupParts, parse, spoken } from '../src/domain/repeatMarks.ts';
import { formatString } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from './audit-ui-fixture.mjs';

const squash = (text) => text.replace(/\s+/g, ' ').trim();
const compact = (text) => text.replace(/\s+/g, '');
const badge = (times) => formatString('reader_repeat_badge', times);
const inWords = (line) => spoken(line, (n) => formatString('reader_repeat_times', n),
  formatString('reader_repeat_group_start'), (n) => formatString('reader_repeat_group_end', n));

// Every source line of an entry, with the group positions it may show (repeats of a line may differ).
function expectedLines(song) {
  const lines = new Map();
  for (const stanza of [...song.verses, ...(song.chorus ? [song.chorus] : [])]) {
    const parts = groupParts(stanza);
    stanza.forEach((line, i) => lines.set(line, (lines.get(line) ?? new Set()).add(parts[i])));
  }
  return lines;
}

test('reader shows repeat marks and speaks them', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const marked = rows.entries.map((entry) => ({ ...entry, lines: expectedLines(songs.get(entry.songId)) }))
    .filter(({ lines }) => [...lines.keys()].some((line) => parse(line).hasMarks));
  const all = marked.flatMap(({ lines }) => [...lines.keys()]);
  expect(all.some((line) => parse(line).pieces.some((p) => p.type === 'repeat')), 'fixture inline mark').toBe(true);
  expect(all.some((line) => parse(line).groupTimes !== null), 'fixture group mark').toBe(true);

  await installFixture(page);
  for (const { bookId, number, lines } of marked) {
    await page.goto(`/reader/${bookId}/${number}`);
    for (const line of lines.keys()) {
      await expect(page.locator(`[data-line=${JSON.stringify(line)}]`).first()).toBeVisible();
    }
    const shown = await page.locator('[data-line]').evaluateAll((nodes) => nodes.map((node) => {
      // What a screen reader gets: no aria-hidden or unrendered content.
      const read = (el) => [...el.childNodes].map((child) => {
        if (child.nodeType === Node.TEXT_NODE) return child.textContent;
        if (child.nodeType !== Node.ELEMENT_NODE || child.hidden || child.getAttribute('aria-hidden') === 'true') return '';
        const style = getComputedStyle(child);
        return style.display === 'none' || style.visibility === 'hidden' ? '' : read(child);
      }).join('');
      const drawn = node.querySelector('[data-shown]');
      const bar = node.querySelector('[data-repeat-bar]');
      return {
        source: node.getAttribute('data-line'),
        part: node.getAttribute('data-group-part') ?? 'NONE',
        read: read(node),
        drawn: drawn && drawn.getAttribute('aria-hidden') === 'true' && drawn.getClientRects().length ? drawn.textContent : null,
        pills: [...node.querySelectorAll('[data-shown] [data-repeat]')].map((pill) => pill.textContent.trim()),
        bar: !bar ? 'none' : bar.getAttribute('aria-hidden') === 'true' && bar.getBoundingClientRect().height > 0 ? 'shown' : 'broken',
      };
    }));
    for (const row of shown) {
      const at = `${bookId}/${number}: ${row.source}`;
      expect(lines.has(row.source), at).toBe(true);
      const parsed = parse(row.source);
      expect(squash(row.read), at).toBe(squash(parsed.hasMarks ? inWords(row.source) : row.source));
      expect([...lines.get(row.source)], at).toContain(row.part);
      expect(row.bar, at).toBe(row.part === 'NONE' ? 'none' : 'shown');
      if (!parsed.hasMarks) continue;
      const times = [...parsed.pieces.filter((p) => p.type === 'repeat').map((p) => p.times),
        ...(parsed.groupTimes === null ? [] : [parsed.groupTimes])];
      expect(row.pills, at).toEqual(times.map(badge));
      const words = parsed.pieces.map((p) => p.type === 'words' ? p.text : badge(p.times)).join('');
      expect(compact(row.drawn ?? ''), at).toBe(compact(words + (parsed.groupTimes === null ? '' : badge(parsed.groupTimes))));
    }
  }
});
