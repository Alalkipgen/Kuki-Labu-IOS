// Search screen exercises only the pinned synthetic fixture.
import { expect, test } from '@playwright/test';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

test('number search, book filter and recent queries survive a reload', async ({ page }) => {
  await installFixture(page);
  await page.goto('/search');
  const input = page.getByRole('searchbox');
  await input.fill('HB 1');
  await expect(page.locator('[data-search-results] [data-entry]')).toHaveCount(1);
  await expect(page.locator('[data-search-results] [data-entry]').first()).toHaveAttribute('data-entry', 'houbungla/1');
  await input.press('Enter');
  await expect.poll(() => page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('kuki-user');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction('settings', 'readonly').objectStore('settings').get('recent_searches');
      read.onsuccess = () => { resolve(read.result); db.close(); };
      read.onerror = () => reject(read.error);
    };
  }))).toEqual('HB 1');
  await page.reload();
  await expect(page.getByRole('button', { name: 'HB 1', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'HB 1', exact: true }).click();
  await expect(input).toHaveValue('HB 1');
  await page.getByRole('group', { name: 'Book filter' }).getByRole('button', { name: 'Ladeilhen' }).click();
  await expect(page.locator('[data-search-results] [data-entry]')).toHaveCount(0);
});
