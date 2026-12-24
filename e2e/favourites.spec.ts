import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`favourites, collections and undo persist at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData(); const entry = rows.entries[0];
    await installFixture(page);
    await page.goto(`/reader/${entry.bookId}/${entry.number}`);
    const add = page.getByRole('button', { name: strings.reader_fav_add });
    await expect(add).toBeEnabled(); await add.click();
    await expect(page.getByRole('button', { name: strings.reader_fav_remove })).toBeVisible();
    await page.getByRole('button', { name: strings.reader_fav_remove }).click();
    await expect(page.locator('.autoscroll').getByRole('button', { name: strings.undo })).toBeVisible();
    await page.locator('.autoscroll').getByRole('button', { name: strings.undo }).click();
    await expect(page.getByRole('button', { name: strings.reader_fav_remove })).toBeVisible();
    await page.goto('/saved');
    const sizes = await page.locator('.saved button, .saved input').evaluateAll((controls) => controls.map((element) => { const rect = element.getBoundingClientRect(); return { width: rect.width, height: rect.height }; }));
    expect(sizes.every((rect) => rect.width >= 44 && rect.height >= 44)).toBe(true);
    await expect(page.locator('.saved li')).toHaveCount(1);
    // A new collection is named in a sheet.
    await page.getByRole('button', { name: strings.collections_new }).click();
    const create = page.getByRole('dialog', { name: strings.collections_new });
    await create.getByLabel(strings.setlists_name_label).fill('Synthetic group');
    await create.getByRole('button', { name: strings.setlists_create, exact: true }).click();
    await expect(create).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Synthetic group', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: strings.reader_add_to_collection }).click();
    await page.getByRole('button', { name: formatString('chords_add_to', 'Synthetic group') }).click();
    await expect(page.getByRole('button', { name: formatString('collection_remove_entry', 'Synthetic group') })).toBeVisible();
    await page.getByRole('button', { name: formatString('collection_remove_entry', 'Synthetic group') }).click();
    await page.getByRole('button', { name: strings.collections_all, exact: true }).click();
    await expect(page.locator('.saved .undo')).toContainText(formatString('collection_removed_entry', 'Synthetic group'));
    // A collection undo must not reserve the Reader's favourite-undo padding.
    await page.locator('.saved li a').first().click();
    await expect(page.locator('article.page')).toHaveCSS('--reader-bottom', '190px');
    await page.goBack();
    await page.getByRole('button', { name: 'Synthetic group', exact: true }).click();
    await page.locator('.saved .undo').getByRole('button', { name: strings.undo }).click();
    await expect(page.getByRole('button', { name: formatString('collection_remove_entry', 'Synthetic group') })).toBeVisible();
    await page.getByRole('button', { name: strings.collection_rename }).click();
    const rename = page.getByRole('dialog', { name: strings.collection_rename });
    await expect(rename.getByLabel(strings.setlists_name_label)).toHaveValue('Synthetic group');
    await rename.getByLabel(strings.setlists_name_label).fill('Synthetic renamed');
    await rename.getByRole('button', { name: strings.setlist_rename, exact: true }).click();
    await expect(rename).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Synthetic renamed', exact: true })).toBeVisible();
    await page.getByRole('button', { name: strings.collection_delete }).click();
    await page.locator('.saved .undo').getByRole('button', { name: strings.undo }).click();
    await expect(page.getByRole('button', { name: 'Synthetic renamed', exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Synthetic renamed', exact: true }).click();
    await expect(page.getByRole('button', { name: formatString('collection_remove_entry', 'Synthetic renamed') })).toBeVisible();
  });
}
