// The Theme screen: 20 preview cards, an immediate look change, Undo for reset customizations.
import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

test('picks a style, resets customizations and undoes it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installFixture(page);
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  // The reader layout is picked in the reader's Aa sheet.
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  const layout = page.getByRole('dialog', { name: strings.reader_sheet_reading }).getByRole('button', { name: strings.web_layout_centered, exact: true });
  await page.getByRole('button', { name: strings.reader_settings }).click();
  await expect(layout).toBeEnabled();
  await layout.click();
  await expect(layout).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/settings');
  // The row's name starts with Theme; Customize theme is the next row (W-138).
  await page.getByRole('button', { name: new RegExp(`^${strings.settings_theme}`) }).click();
  await expect(page).toHaveURL(/\/settings\/ui-style-studio$/);
  const cards = page.locator('[data-preview]');
  await expect(cards).toHaveCount(20);
  const card = (name: string) => page.locator(`[data-preview="${name}"]`);
  await expect(card('LIQUID_GLASS')).toHaveAttribute('aria-pressed', 'true');
  await card('NEO_BRUTAL').click();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-style', 'NEO_BRUTAL');
  await expect(card('NEO_BRUTAL')).toHaveAttribute('aria-pressed', 'true');
  await expect(card('NEO_BRUTAL')).toContainText(strings.web_style_neo_brutal);
  const undo = page.getByRole('status').filter({ hasText: strings.theme_customizations_reset });
  await undo.getByRole('button', { name: strings.undo }).click();
  await expect(html).toHaveAttribute('data-style', 'LIQUID_GLASS');
  await expect(undo).toBeHidden();
  await page.getByRole('button', { name: strings.reader_back, exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await expect(page.locator('article.page')).toHaveClass(/centered/);
});

test('opens from a link and fits small screens with large targets', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installFixture(page);
  for (const size of [{ width: 320, height: 480 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size); await page.goto('/settings/ui-style-studio');
    await expect(page.getByRole('heading', { level: 1, name: strings.settings_theme })).toBeVisible();
    const boxes = await page.locator('[data-preview]').evaluateAll((cards) => cards.map((card) => {
      const box = card.getBoundingClientRect();
      return { left: box.left, right: box.right, height: box.height, width: box.width };
    }));
    expect(boxes).toHaveLength(20);
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(-1); expect(box.right).toBeLessThanOrEqual(size.width + 1);
      expect(Math.min(box.height, box.width)).toBeGreaterThanOrEqual(44);
    }
  }
  await page.getByRole('button', { name: strings.reader_back, exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
});
