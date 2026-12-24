// Reader visibility uses only synthetic entries.
import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

test('reader visibility switches persist and control synthetic sol-fa', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.evaluate((songId) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('kuki-hymns');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('songs', 'readwrite'), store = tx.objectStore('songs');
      const get = store.get(songId);
      get.onsuccess = () => store.put({ ...get.result, solfa: 'Doh is C' });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }), entry.songId);
  await page.goto('/settings');
  // Show & hide opens as a sheet of switches.
  const sheet = page.getByRole('dialog', { name: strings.settings_show_hide });
  const solfa = sheet.getByRole('switch', { name: strings.settings_show_solfa });
  const chorus = sheet.getByRole('switch', { name: strings.settings_full_chorus });
  await page.getByRole('button', { name: strings.settings_show_hide }).click();
  await expect(solfa).toBeChecked();
  await solfa.click(); await expect(solfa).not.toBeChecked();
  await chorus.click(); await expect(chorus).not.toBeChecked();
  await expect(sheet.getByRole('switch', { name: strings.settings_show_chords })).toBeChecked();
  await expect(sheet.getByLabel(strings.settings_keep_screen_on)).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: strings.settings_show_hide }).click();
  await expect(solfa).not.toBeChecked(); await expect(chorus).not.toBeChecked();
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await expect(page.locator('article.page')).toBeVisible();
  await expect(page.getByText('Doh is C')).toHaveCount(0);
});

test('supported keep-screen-on switch saves and prevents wake requests when off', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'userAgent', { configurable: true, get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X)' });
    Object.assign(window, { wakeRequests: 0 });
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({
      request: async () => { (window as unknown as { wakeRequests: number }).wakeRequests++; throw new Error('synthetic'); },
    }) });
  });
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.goto('/settings');
  const open = page.getByRole('button', { name: strings.settings_show_hide });
  const keepOn = page.getByRole('dialog', { name: strings.settings_show_hide }).getByRole('switch', { name: strings.settings_keep_screen_on });
  await open.click();
  await expect(keepOn).toBeChecked();
  await keepOn.click(); await expect(keepOn).not.toBeChecked();
  await page.reload(); await open.click(); await expect(keepOn).not.toBeChecked();
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await expect(page.locator('article.page')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { wakeRequests: number }).wakeRequests)).toBe(0);
});
