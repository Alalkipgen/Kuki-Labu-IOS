// Reader settings checks use only the synthetic corpus fixture.
import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

test('reader text size and spacing persist and apply to the reader', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.goto('/settings');
  // Text & spacing opens as a sheet from its row.
  const row = page.getByRole('button', { name: strings.settings_text_spacing });
  const sheet = page.getByRole('dialog', { name: strings.settings_text_spacing });
  await row.click();
  await sheet.getByRole('button', { name: strings.reader_text_larger }).click();
  await expect(sheet.getByText(formatString('settings_text_size_value', 17), { exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: formatString('settings_line_spacing_value', '1.8') }).click();
  await expect(sheet.getByRole('button', { name: formatString('settings_line_spacing_value', '1.8') })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByLabel(formatString('settings_custom_size_label', 10, 40)).fill('23');
  await sheet.getByRole('button', { name: strings.settings_apply }).click();
  await expect(sheet.getByText(formatString('settings_text_size_value', 23), { exact: true })).toBeVisible();
  await page.reload();
  await expect(row).toContainText(formatString('settings_text_spacing_value', 23, formatString('settings_line_spacing_value', '1.8')));
  await row.click();
  await expect(sheet.getByText(formatString('settings_text_size_value', 23), { exact: true })).toBeVisible();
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
    // Auto-scroll opens as a sheet in Settings; layout and background are in the reader's Aa sheet.
    const scroll = page.getByRole('dialog', { name: strings.settings_autoscroll });
    const look = page.getByRole('dialog', { name: strings.reader_sheet_reading });
    const delay = scroll.getByRole('group', { name: strings.settings_autoscroll_delay }).getByRole('button', { name: formatString('settings_delay_seconds', 5), exact: true });
    const layout = look.getByRole('group', { name: strings.web_reader_layout }).getByRole('button', { name: strings.web_layout_centered, exact: true });
    const night = look.getByRole('group', { name: strings.reader_look_background }).getByRole('button', { name: strings.background_night, exact: true });
    await expect(page.getByRole('button', { name: strings.reader_look })).toHaveCount(0);
    await page.getByRole('button', { name: strings.settings_autoscroll }).click();
    await scroll.getByRole('button', { name: strings.settings_duration_more }).click();
    await expect(scroll.getByText('2:40', { exact: true })).toBeVisible();
    await delay.click();
    await expect(delay).toHaveAttribute('aria-pressed', 'true');
    await scroll.getByRole('button', { name: strings.settings_close }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: strings.settings_autoscroll })).toContainText(formatString('settings_autoscroll_value_delay', '2:40', 5));
    await page.getByRole('button', { name: strings.settings_autoscroll }).click();
    await expect(scroll.getByText('2:40', { exact: true })).toBeVisible();
    await expect(delay).toHaveAttribute('aria-pressed', 'true');
    await scroll.getByRole('button', { name: strings.settings_close }).click();
    await page.goto(`/reader/${entry.bookId}/${entry.number}`);
    await page.getByRole('button', { name: strings.reader_settings }).click();
    await layout.click();
    await expect(layout).toHaveAttribute('aria-pressed', 'true');
    await night.click();
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await page.getByRole('button', { name: strings.reader_settings }).click();
    await expect(layout).toHaveAttribute('aria-pressed', 'true');
    await expect(night).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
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
