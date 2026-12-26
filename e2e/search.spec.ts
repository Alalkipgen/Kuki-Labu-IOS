// Search screen exercises only the pinned synthetic fixture.
import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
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

test('"Show all" opens a group for one query in one filter; a new query or filter starts collapsed', async ({ page }) => {
  await installFixture(page);
  await page.goto('/search');
  const input = page.getByRole('searchbox');
  const results = page.locator('[data-search-results] section');
  // A group with more than 25 hits shows 25 rows and its "Show all" button.
  const more = page.getByRole('button', { name: new RegExp(`^${strings.search_show_all.replace('%1$d', '\\d+')}$`) });
  const capped = async () => {
    await expect(results.filter({ has: more }).first()).toBeVisible();
    // Held by its heading, so the section stays found once its button is gone.
    const heading = await results.filter({ has: more }).first().locator('h2').textContent();
    const section = results.filter({ has: page.getByRole('heading', { name: heading ?? '', exact: true }) });
    await expect(section.locator('[data-entry]')).toHaveCount(25);
    return section;
  };
  const open = async () => {
    const section = await capped();
    const total = Number(await section.locator('h2 span').textContent());
    await section.getByRole('button', { name: formatString('search_show_all', total) }).click();
    await expect(section.locator('[data-entry]')).toHaveCount(total);
  };
  await input.fill('jesu');
  await open();
  // A new query starts collapsed again.
  await input.fill('pathen');
  await capped();
  await open();
  // So does a new book filter.
  await page.getByRole('group', { name: strings.search_book_filter }).getByRole('button', { name: 'Houbungla', exact: true }).click();
  await capped();
});
