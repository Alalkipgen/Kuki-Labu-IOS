// Reader settings checks use only the synthetic corpus fixture.
import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

test('reader text size and spacing persist and apply to the reader', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: strings.reader_text_larger }).click();
  await expect(page.getByText(formatString('settings_text_size_value', 17))).toBeVisible();
  await page.getByRole('button', { name: formatString('settings_line_spacing_value', '1.8') }).click();
  await page.getByLabel(formatString('settings_custom_size_label', 10, 40)).fill('23');
  await page.getByRole('button', { name: strings.settings_apply }).click();
  await expect(page.getByText(formatString('settings_text_size_value', 23))).toBeVisible();
  await page.reload();
  await expect(page.getByText(formatString('settings_text_size_value', 23))).toBeVisible();
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  const verse = page.locator('section.verse').first();
  await expect(verse).toHaveCSS('font-size', '23px');
  await expect.poll(() => verse.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))).toBeCloseTo(41.4, 0);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`local auto-scroll and reader appearance settings persist at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const entry = rows.entries[0];
    await installFixture(page);
    await page.goto('/settings');
    const more = page.getByRole('button', { name: strings.settings_duration_more });
    await more.click();
    await expect(page.getByText('2:40', { exact: true })).toBeVisible();
    await page.getByLabel(strings.settings_autoscroll_delay).selectOption('5');
    await expect(page.getByLabel(strings.settings_autoscroll_delay)).toHaveValue('5');
    await page.getByLabel(strings.web_reader_layout).selectOption('CENTERED');
    await expect(page.getByLabel(strings.web_reader_layout)).toHaveValue('CENTERED');
    await page.getByLabel(strings.reader_look_background).selectOption('5');
    await expect(page.getByLabel(strings.reader_look_background)).toHaveValue('5');
    await page.reload();
    await expect(page.getByText('2:40', { exact: true })).toBeVisible();
    await expect(page.getByLabel(strings.settings_autoscroll_delay)).toHaveValue('5');
    await expect(page.getByLabel(strings.web_reader_layout)).toHaveValue('CENTERED');
    await expect(page.getByLabel(strings.reader_look_background)).toHaveValue('5');
    await page.goto(`/reader/${entry.bookId}/${entry.number}`);
    await expect(page.locator('article.page')).toHaveClass(/centered/);
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(15, 23, 42)');
    await expect(page.locator('.autoscroll .status')).toHaveText(formatString('reader_autoscroll_total', '2:40'));
    await page.getByRole('button', { name: strings.reader_autoscroll_play }).click();
    await expect(page.getByText(formatString('reader_autoscroll_starting', 5))).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`settings retains safe-area bottom spacing at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await installFixture(page); await page.goto('/settings');
    const padding = await page.locator('.settings').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
    expect(padding).toBeGreaterThanOrEqual(88);
    const safeAreaRule = await page.evaluate(() => Array.from(document.styleSheets).some((sheet) =>
      Array.from(sheet.cssRules).some((rule) => rule instanceof CSSStyleRule && rule.selectorText.includes('.settings') && rule.style.cssText.includes('safe-area-inset-bottom'))));
    expect(safeAreaRule).toBe(true);
  });
}
