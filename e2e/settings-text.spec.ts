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
