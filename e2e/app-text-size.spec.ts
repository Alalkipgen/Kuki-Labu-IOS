// App text size (W-148) with the synthetic corpus only: Android's steps scale the chrome, never the lyrics.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readerTypography } from '../src/models/readingTypography.ts';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

const value = (percent: number) => formatString('settings_app_text_size_value', percent);
// Computed sizes in px as numbers: WebKit keeps calc(16px * 1.3) as 20.799999px, so compare to 0.01 px.
const pixels = (size: string) => parseFloat(size);
const rootSize = async (page: Page) => pixels(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize));
const fontSize = async (locator: Locator) => pixels(await locator.evaluate((el) => getComputedStyle(el).fontSize));
const seed = (page: Page, percent: number) => page.evaluate((stored) => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open('kuki-user');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction('settings', 'readwrite');
    tx.objectStore('settings').put(stored, 'app_text_scale_percent');
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onabort = () => reject(tx.error);
  };
}), percent);

// Text that leaves the screen sideways, or that an overflow-hidden box cuts, outside a sideways scroller.
const cutText = () => {
  const found: string[] = [];
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width) found.push(`page ${document.documentElement.scrollWidth}>${width}`);
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.unseen')) continue;
    if (![...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim())) continue;
    const style = getComputedStyle(el), box = el.getBoundingClientRect();
    if (style.display === 'none' || style.visibility === 'hidden' || !box.width || !box.height) continue;
    const label = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${el.textContent!.trim().slice(0, 20)}"`;
    if (style.textOverflow !== 'ellipsis' && !/\d/.test(style.getPropertyValue('-webkit-line-clamp')) && el.scrollWidth > el.clientWidth + 1 && /(hidden|clip)/.test(style.overflowX)) found.push(`clipped ${label}`);
    if (el.scrollWidth > el.clientWidth + 1 && style.overflowX === 'visible' && el.clientWidth) found.push(`spills ${label}`);
    let scrolls = false, scrollsDown = false;
    for (let up = el.parentElement; up; up = up.parentElement) {
      const outer = getComputedStyle(up);
      if (/(auto|scroll)/.test(outer.overflowX)) { scrolls = true; break; }
      if (/(auto|scroll)/.test(outer.overflowY)) scrollsDown = true;
      const edge = up.getBoundingClientRect();
      // A box that scrolls down still cuts sideways; one that clips both ways cuts every edge.
      if (/(hidden|clip)/.test(outer.overflowX) && (box.left < edge.left - 1 || box.right > edge.right + 1)) found.push(`cut by ${up.tagName.toLowerCase()}.${String(up.className).split(' ')[0]}: ${label}`);
      if (!scrollsDown && /(hidden|clip)/.test(outer.overflowY) && (box.top < edge.top - 1 || box.bottom > edge.bottom + 1)) found.push(`cut by ${up.tagName.toLowerCase()}.${String(up.className).split(' ')[0]}: ${label}`);
    }
    if (!scrolls && (box.left < -1 || box.right > width + 1)) found.push(`off screen ${label}`);
  }
  return found;
};

test('App text size sits under Text & spacing, persists, paints first and returns to 100 %', async ({ page }) => {
  await installFixture(page);
  await page.goto('/settings');
  const row = page.getByRole('button', { name: strings.settings_app_text_size });
  const rows = page.locator('.rows').filter({ has: row }).getByRole('button');
  await expect(row).toContainText(value(100));
  const names = await rows.evaluateAll((items) => items.map((item) => item.textContent ?? ''));
  const at = names.findIndex((name) => name.includes(strings.settings_text_spacing));
  expect(names[at + 1]).toContain(strings.settings_app_text_size);
  expect(await rootSize(page)).toBeCloseTo(16, 2);
  await row.click();
  const sheet = page.getByRole('dialog', { name: strings.settings_app_text_size });
  await expect(sheet.getByRole('radio')).toHaveCount(5);
  await expect(sheet.getByRole('radio', { name: value(100) })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('radio', { name: value(130) }).click();
  await expect(sheet.getByRole('radio', { name: value(130) })).toHaveAttribute('aria-checked', 'true');
  expect(await rootSize(page)).toBeCloseTo(20.8, 2);
  // The boot script draws the size before the app starts, so the first paint is already scaled:
  // the scale is on <html> as soon as <body> exists (before any app code), and the first frame,
  // which waits for the stylesheets, is drawn at it.
  await page.addInitScript(() => {
    const seen = window as unknown as { firstScale: string; firstSize: string };
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      seen.firstScale = document.documentElement.style.getPropertyValue('--kl-app-scale');
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
    requestAnimationFrame(() => { seen.firstSize = getComputedStyle(document.documentElement).fontSize; });
  });
  await page.reload();
  await page.waitForFunction(() => (window as unknown as { firstSize?: string }).firstSize !== undefined);
  expect(await page.evaluate(() => (window as unknown as { firstScale: string }).firstScale)).toBe('1.3');
  expect(pixels(await page.evaluate(() => (window as unknown as { firstSize: string }).firstSize))).toBeCloseTo(20.8, 2);
  await expect(row).toContainText(value(130));
  // A customized look keeps the size.
  await page.goto('/settings/ui-style-studio');
  await page.locator('.studio').getByRole('button', { name: strings.settings_customize_theme }).click();
  expect(await rootSize(page)).toBeCloseTo(20.8, 2);
  await page.goto('/settings');
  await row.click();
  await sheet.getByRole('radio', { name: value(100) }).click();
  await expect(sheet.getByRole('radio', { name: value(100) })).toHaveAttribute('aria-checked', 'true');
  expect(await rootSize(page)).toBeCloseTo(16, 2);
  expect(await page.evaluate(() => [document.documentElement.style.getPropertyValue('--kl-app-scale'), localStorage.getItem('kl.app_text_scale')])).toEqual(['', null]);
});

for (const percent of [80, 100, 130]) for (const width of [320, 375]) {
  test(`${percent} % at ${width}px: chrome and the reader's number scale, lyrics stay, nothing is cut`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 640 });
    const { rows } = await fixtureData();
    const entry = rows.entries[0];
    await installFixture(page);
    await seed(page, percent);
    const scale = percent / 100;
    await page.goto(`/reader/${entry.bookId}/${entry.number}`);
    const verse = page.locator('section.verse').first();
    await expect(verse).toBeVisible();
    expect(await rootSize(page)).toBeCloseTo(16 * scale, 2);
    await expect(verse).toHaveCSS('font-size', `${readerTypography(undefined, undefined, undefined).size}px`);
    await expect.poll(() => fontSize(page.locator('button.number'))).toBeCloseTo(20 * scale, 2);
    await expect.poll(() => fontSize(page.locator('.meta').first())).toBeCloseTo(15 * scale, 2);
    expect(await page.evaluate(cutText)).toEqual([]);
    for (const [name, open] of [[strings.reader_sheet_reading, strings.reader_settings], [strings.reader_more_options, strings.reader_more_options]]) {
      await page.getByRole('button', { name: open }).click();
      await expect(page.getByRole('dialog', { name })).toBeVisible();
      await page.waitForTimeout(400);
      expect(await page.evaluate(cutText), name).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name })).toBeHidden();
    }
    for (const path of ['/', '/search', '/saved', '/settings']) {
      await page.goto(path);
      await expect(page.locator('nav').first()).toBeVisible();
      await page.waitForTimeout(400);
      expect(await page.evaluate(cutText), path).toEqual([]);
    }
    await page.getByRole('button', { name: strings.settings_app_text_size }).click();
    const sheet = page.getByRole('dialog', { name: strings.settings_app_text_size });
    await expect(sheet.getByRole('radio', { name: value(percent) })).toHaveAttribute('aria-checked', 'true');
    await page.waitForTimeout(400);
    expect(await page.evaluate(cutText), 'size sheet').toEqual([]);
    for (const radio of await sheet.getByRole('radio').all()) expect((await radio.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  });
}
