import { expect, test } from '@playwright/test';
import { strings, formatString } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`own chords are added, kept and deleted at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/reader/houbungla/39');
    // Add and Edit chords live in the reader's Aa sheet.
    const reading = page.getByRole('dialog', { name: strings.reader_sheet_reading });
    await page.getByRole('button', { name: strings.reader_settings }).click();
    await reading.getByRole('button', { name: strings.reader_edit_chords }).click();
    const editor = page.getByRole('dialog', { name: strings.reader_edit_chords });
    const remove = editor.getByRole('button', { name: strings.chords_delete, exact: true }).first();
    await expect(remove).toBeDisabled();
    const word = editor.locator('.word').nth(1);
    const box = (await word.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(43.5); expect(box.height).toBeGreaterThanOrEqual(43.5);
    await word.click();
    const palette = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: strings.chords_ok }) });
    await expect(palette.getByRole('button', { name: formatString('chords_key_major', 'F') })).toHaveAttribute('aria-pressed', 'true');
    expect((await palette.getByRole('button', { name: formatString('chords_key_major', 'F') }).boundingBox())!.width).toBeGreaterThanOrEqual(43.5);
    await palette.getByRole('button', { name: 'B♭ IV', exact: true }).click();
    await palette.getByRole('button', { name: '7', exact: true }).click();
    const ok = palette.getByRole('button', { name: strings.chords_ok });
    await ok.scrollIntoViewIfNeeded(); await ok.click();
    await expect(word.locator('.chord')).toHaveText('Bb7');
    await expect(remove).toBeEnabled();
    expect(await editor.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    await editor.getByRole('button', { name: strings.reader_setlist_done }).click();
    await expect(editor).toHaveCount(0);
    await expect(page.locator('article .chord', { hasText: 'Bb7' })).toHaveCount(1);
    await page.reload();
    await expect(page.locator('article .chord', { hasText: 'Bb7' })).toHaveCount(1);
    await page.getByRole('button', { name: strings.reader_settings }).click();
    await reading.getByRole('button', { name: strings.reader_edit_chords }).click();
    await remove.click();
    const confirm = page.getByRole('dialog', { name: strings.chords_delete_title });
    await confirm.getByRole('button', { name: strings.chords_delete, exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: strings.chords_deleted })).toBeVisible();
    await expect(page.locator('article .chord', { hasText: 'Bb7' })).toHaveCount(0);
  });
}
