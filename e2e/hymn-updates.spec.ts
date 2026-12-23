import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';
for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`hymn updates are fail-closed and show storage at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    const requests: string[] = [];
    page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/pack/')) requests.push(request.url()); });
    await installFixture(page); await page.goto('/settings');
    await page.getByRole('button', { name: strings.hymns_title }).click();
    const dialog = page.getByRole('dialog', { name: strings.hymns_title });
    await expect(dialog).toContainText(/Device storage/);
    await dialog.getByRole('button', { name: strings.web_hymn_check }).click();
    await expect(dialog.getByRole('status')).toHaveText(strings.web_hymn_unavailable);
    expect(requests).toEqual([]);
    await dialog.getByRole('button', { name: strings.settings_close }).click();
    await expect(dialog).toHaveCount(0);
  });
}
