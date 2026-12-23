import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`setlist editing persists and reorders at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData(); const [a, b] = rows.entries;
    const label = (entry: typeof a) => `${entry.bookId} ${entry.number}`;
    await installFixture(page); await page.goto('/saved');
    await page.getByRole('button', { name: strings.setlists_title, exact: true }).click();
    const screen = page.locator('.setlists');
    await screen.getByLabel(strings.setlists_name_label).fill('Synthetic list');
    await screen.getByRole('button', { name: strings.setlists_create }).click();
    await expect(screen.getByRole('heading', { name: 'Synthetic list' })).toBeVisible();
    await screen.getByRole('button', { name: strings.web_setlist_pick }).click();
    await screen.getByRole('button', { name: formatString('web_setlist_add', label(a)), exact: true }).click();
    await screen.getByRole('button', { name: formatString('web_setlist_add', label(b)), exact: true }).click();
    await screen.getByRole('button', { name: strings.web_setlist_pick }).click();
    const entries = screen.locator('.entries li'); await expect(entries).toHaveCount(2);
    await screen.getByRole('button', { name: formatString('web_setlist_move_up', label(b)) }).click();
    await expect(entries.first().getByRole('button', { name: formatString('web_setlist_remove', label(b)) })).toBeVisible();
    const sizes = await screen.locator('button, input').evaluateAll((controls) => controls.map((control) => { const rect = control.getBoundingClientRect(); return { width: rect.width, height: rect.height }; }));
    expect(sizes.every((rect) => rect.width >= 44 && rect.height >= 44)).toBe(true);
    await screen.getByLabel(strings.setlists_name_label).fill('Renamed list');
    await screen.getByRole('button', { name: strings.setlist_rename }).click();
    await expect(screen.getByRole('heading', { name: 'Renamed list' })).toBeVisible();
    await page.reload(); await page.getByRole('button', { name: strings.setlists_title, exact: true }).click();
    await screen.getByRole('button', { name: 'Renamed list', exact: true }).click();
    await expect(screen.locator('.entries li').first().getByRole('button', { name: formatString('web_setlist_remove', label(b)) })).toBeVisible();
    await screen.getByRole('button', { name: formatString('web_setlist_remove', label(b)) }).click();
    await expect(screen.locator('.entries li')).toHaveCount(1);
    await screen.getByRole('button', { name: strings.setlist_delete, exact: true }).click();
    await expect(screen.getByText(formatString('setlist_delete_confirm', 'Renamed list'))).toBeVisible();
    await screen.getByRole('button', { name: strings.setlist_delete, exact: true }).click();
    await expect(screen.getByRole('heading', { name: strings.setlists_empty_title })).toBeVisible();
  });
}
