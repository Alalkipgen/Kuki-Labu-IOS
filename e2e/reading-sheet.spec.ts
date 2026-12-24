// The reader's Aa sheet: text, Show chips and Look change the open page and stay after a reload.
import { expect, test, type Page } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

async function addSolfa(page: Page, songId: string) {
  await page.evaluate((id) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('kuki-hymns');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('songs', 'readwrite'), store = tx.objectStore('songs');
      const get = store.get(id);
      get.onsuccess = () => store.put({ ...get.result, solfa: 'Doh is Bb, la' });
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }), songId);
}

const lineHeight = (page: Page) => page.locator('section.verse').first().evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`the Aa sheet sets text, Show chips and look, and they survive a reload at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData();
    const entry = rows.entries[0];
    await installFixture(page);
    await addSolfa(page, entry.songId);
    await page.goto(`/reader/${entry.bookId}/${entry.number}`);
    const verse = page.locator('section.verse').first();
    const article = page.locator('article.page');
    const solfa = page.getByText('Doh is B♭ · la');
    await expect(verse).toHaveCSS('font-size', '16px');
    await expect(solfa).toBeVisible();
    // The top bar (back, Aa, more) and the dock are real, uncovered 44px targets.
    await expect(page.locator('header.bar button')).toHaveCount(3);
    const targets = await page.locator('header.bar button, .autoscroll .dock button').evaluateAll((items) => items.map((button) => {
      const r = button.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { width: r.width, height: r.height, hit: button.contains(hit) };
    }));
    expect(targets.length).toBe(8);
    expect(targets.every((target) => target.width >= 44 && target.height >= 44 && target.hit)).toBe(true);

    await page.getByRole('button', { name: strings.reader_settings }).click();
    const reading = page.getByRole('dialog', { name: strings.reader_sheet_reading });
    await expect(reading).toBeVisible();
    await reading.getByRole('button', { name: strings.reader_text_larger }).click();
    await expect(verse).toHaveCSS('font-size', '17px');
    await expect(reading.getByText(formatString('settings_text_size_value', 17), { exact: true })).toBeVisible();
    await expect(reading.getByRole('slider', { name: strings.settings_text_size })).toHaveValue('17');
    await reading.getByRole('group', { name: strings.settings_line_spacing }).getByRole('button', { name: strings.reader_spacing_relaxed }).click();
    await expect.poll(() => lineHeight(page)).toBeCloseTo(30.6, 0);
    const solfaChip = reading.getByRole('button', { name: strings.reader_chip_solfa });
    await expect(solfaChip).toHaveAttribute('aria-pressed', 'true');
    await solfaChip.click();
    await expect(solfaChip).toHaveAttribute('aria-pressed', 'false');
    await expect(solfa).toHaveCount(0);
    await reading.getByRole('group', { name: strings.reader_look_background }).getByRole('button', { name: strings.background_night }).click();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(15, 23, 42)');
    await expect(article).toHaveCSS('color', 'rgb(248, 250, 252)');
    // The page tint stays on the page: the sheet keeps the look's own ink.
    const ink = await reading.evaluate((sheet) => {
      const probe = document.createElement('i');
      probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--kl-on-surface').trim();
      document.body.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return { sheet: getComputedStyle(sheet).color, expected };
    });
    expect(ink.sheet).toBe(ink.expected);
    expect(ink.sheet).not.toBe('rgb(248, 250, 252)');
    const themes = reading.getByRole('group', { name: strings.settings_theme });
    await themes.getByRole('button', { name: strings.theme_dark }).click();
    await expect(page.locator('html')).toHaveAttribute('data-style', 'LINEAR_DARK');
    await expect(themes.getByRole('button', { name: strings.theme_dark })).toHaveAttribute('aria-pressed', 'true');
    await expect(reading.getByText(strings.theme_customizations_reset)).toHaveCount(0);
    await reading.getByRole('group', { name: strings.web_reader_layout }).getByRole('button', { name: strings.web_layout_centered }).click();
    await expect(article).toHaveClass(/centered/);
    // As on Android, a new theme resets the layout and offers Undo.
    await themes.getByRole('button', { name: strings.theme_light }).click();
    await expect(page.locator('html')).toHaveAttribute('data-style', 'LIQUID_GLASS');
    await expect(article).not.toHaveClass(/centered/);
    await reading.getByRole('button', { name: strings.undo }).click();
    await expect(page.locator('html')).toHaveAttribute('data-style', 'LINEAR_DARK');
    await expect(article).toHaveClass(/centered/);
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(15, 23, 42)');
    await reading.getByRole('button', { name: strings.reader_close }).click();
    await expect(reading).toHaveCount(0);

    await page.reload();
    await expect(verse).toHaveCSS('font-size', '17px');
    await expect.poll(() => lineHeight(page)).toBeCloseTo(30.6, 0);
    await expect(article).toHaveClass(/centered/);
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(15, 23, 42)');
    await expect(page.locator('html')).toHaveAttribute('data-style', 'LINEAR_DARK');
    await expect(solfa).toHaveCount(0);
    await page.getByRole('button', { name: strings.reader_settings }).click();
    await expect(reading.getByRole('button', { name: strings.reader_chip_solfa })).toHaveAttribute('aria-pressed', 'false');
    await expect(reading.getByRole('group', { name: strings.settings_line_spacing }).getByRole('button', { name: strings.reader_spacing_relaxed })).toHaveAttribute('aria-pressed', 'true');
    await expect(reading.getByRole('group', { name: strings.reader_look_background }).getByRole('button', { name: strings.background_night })).toHaveAttribute('aria-pressed', 'true');
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`the Aa sheet's Look picks the lyrics header, verse and chorus as on Android at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page);
    await page.goto('/reader/houbungla/39');
    const article = page.locator('article.page');
    await expect(article).toHaveAttribute('data-header', 'COMPACT');
    await page.getByRole('button', { name: strings.reader_settings }).click();
    const reading = page.getByRole('dialog', { name: strings.reader_sheet_reading });
    const header = reading.getByRole('radiogroup', { name: strings.customizer_lyrics_header });
    const verse = reading.getByRole('radiogroup', { name: strings.customizer_lyrics_verse });
    const chorus = reading.getByRole('radiogroup', { name: strings.customizer_lyrics_chorus });
    // Three sketch cards each, side by side, each a 44px target; the stored choice is checked.
    for (const group of [header, verse, chorus]) {
      const boxes = await group.getByRole('radio').evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect));
      expect(boxes).toHaveLength(3);
      expect(boxes.every((box) => box.width >= 44 && box.height >= 44 && Math.abs(box.top - boxes[0]!.top) < 1)).toBe(true);
      expect(boxes[2]!.right).toBeLessThanOrEqual(viewport.width);
    }
    await expect(header.getByRole('radio', { name: strings.header_compact })).toHaveAttribute('aria-checked', 'true');
    await expect(verse.getByRole('radio', { name: strings.verse_inline })).toHaveAttribute('aria-checked', 'true');
    await expect(chorus.getByRole('radio', { name: strings.chorus_band })).toHaveAttribute('aria-checked', 'true');
    // Each pick redraws the page behind the sheet.
    await header.getByRole('radio', { name: strings.header_classic }).click();
    await expect(article).toHaveAttribute('data-header', 'CLASSIC');
    await expect(header.getByRole('radio', { name: strings.header_classic })).toHaveAttribute('aria-checked', 'true');
    await verse.getByRole('radio', { name: strings.verse_label }).click();
    await expect(article.locator('.verse-label').first()).toHaveText(formatString('reader_verse', 1));
    await chorus.getByRole('radio', { name: strings.chorus_card }).click();
    await expect(article).toHaveAttribute('data-chorus', 'CARD');
    // Verse and chorus styles belong to the default layout: other layouts hide their pickers.
    const layouts = reading.getByRole('group', { name: strings.web_reader_layout });
    await layouts.getByRole('button', { name: strings.web_layout_centered }).click();
    await expect(article).toHaveClass(/centered/);
    await expect(verse).toHaveCount(0);
    await expect(chorus).toHaveCount(0);
    await expect(header.getByRole('radio', { name: strings.header_classic })).toHaveAttribute('aria-checked', 'true');
    await layouts.getByRole('button', { name: strings.web_layout_carded }).click();
    await expect(chorus.getByRole('radio', { name: strings.chorus_card })).toHaveAttribute('aria-checked', 'true');
    await reading.getByRole('button', { name: strings.reader_close }).click();

    await page.reload();
    await expect(article).toHaveAttribute('data-header', 'CLASSIC');
    await expect(article).toHaveAttribute('data-chorus', 'CARD');
    await expect(article.locator('.verse-label').first()).toHaveText(formatString('reader_verse', 1));
    // The same choices as the Style Customizer's Lyrics tab.
    await page.goto('/settings/style-customizer');
    await page.locator('.customizer').getByRole('button', { name: strings.customizer_tab_lyrics }).click();
    await expect(page.locator('.customizer').getByRole('radiogroup', { name: strings.customizer_lyrics_verse }).getByRole('radio', { name: strings.verse_label })).toHaveAttribute('aria-checked', 'true');
  });
}

test('the Aa sheet holds Add chords and the reader keeps its number chip and chorus card', async ({ page }) => {
  await installFixture(page);
  await page.goto('/reader/houbungla/2');
  const article = page.locator('article.page');
  await expect(article.getByRole('button', { name: formatString('reader_number_go_to', 2) })).toBeVisible();
  const chorus = article.locator('.chorus').first();
  await expect(chorus.locator('.chorus-label')).toHaveCSS('text-transform', 'uppercase');
  await expect(chorus).toHaveCSS('border-left-width', '3px');
  // Chord editing moved from the page header into the sheet.
  await expect(article.getByRole('button', { name: strings.reader_add_chords })).toHaveCount(0);
  await page.getByRole('button', { name: strings.reader_settings }).click();
  const reading = page.getByRole('dialog', { name: strings.reader_sheet_reading });
  await reading.getByRole('button', { name: strings.reader_add_chords }).click();
  await expect(reading).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: strings.reader_edit_chords })).toBeVisible();
});
