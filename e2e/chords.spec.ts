import { expect, test } from '@playwright/test';
import { strings, formatString } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`chords over the words, hidden by the chip and the switch at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/reader/houbungla/39');
    const label = formatString('reader_chip_chords_key', 'F');
    const chip = page.getByRole('button', { name: label, exact: true });
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const chorded = page.locator('article .chorded').first();
    await expect(chorded).toBeVisible();
    const chord = chorded.locator('.chord').filter({ hasText: /[A-G]/ }).first();
    const syllable = chord.locator('xpath=following-sibling::span[1]');
    expect((await chord.boundingBox())!.y).toBeLessThan((await syllable.boundingBox())!.y);
    const overflow = await page.evaluate(() => [...document.querySelectorAll('article .chorded')]
      .some((line) => line.scrollWidth > line.clientWidth + 1));
    expect(overflow).toBe(false);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('article .chorded')).toHaveCount(0);
    await page.reload();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await page.goto('/settings');
    await page.getByRole('button', { name: strings.settings_show_hide }).click();
    const toggle = page.getByRole('dialog', { name: strings.settings_show_hide }).getByRole('switch', { name: strings.settings_show_chords });
    await expect(toggle).not.toBeChecked(); await toggle.click(); await expect(toggle).toBeChecked();
    await page.goto('/reader/houbungla/39');
    await expect(page.locator('article .chorded').first()).toBeVisible();
  });
}
