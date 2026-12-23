import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`chords are shared, imported and undone at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => false }));
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/reader/houbungla/39');
    const more = page.getByRole('button', { name: strings.reader_more_options });
    expect((await more.boundingBox())!.width).toBeGreaterThanOrEqual(43.5);
    await more.click();
    const sheet = page.getByRole('dialog', { name: strings.reader_more_options });
    const download = page.waitForEvent('download');
    await sheet.getByRole('button', { name: strings.reader_share_chords }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^39[ _].+\.cho$/);
    const exported = await readFile(await file.path(), 'utf8');
    expect(exported).toContain('{key: F}');
    const choose = async (content: string) => {
      await more.click();
      await sheet.locator('input[type="file"]').setInputFiles({ name: 'x.cho', mimeType: '', buffer: Buffer.from(content) });
    };
    await choose('no chords here');
    await expect(page.getByRole('alert')).toHaveText(strings.chords_import_mismatch);
    await choose('\uFEFF' + exported.replace('{key: F}', '{key: G}'));
    await expect(page.getByRole('status').filter({ hasText: strings.chords_imported })).toBeVisible();
    await expect(page.getByRole('button', { name: /Chords · G/ })).toBeVisible();
    await page.getByRole('button', { name: strings.undo, exact: true }).click();
    await expect(page.getByRole('button', { name: /Chords · F/ })).toBeVisible();
  });
}
