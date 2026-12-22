import { test, expect } from '@playwright/test';

test('Floor-device spike imports synthetic rows and rolls back an actual key error', async ({ page }) => {
  const external = [];
  page.on('request', (request) => { if (new URL(request.url()).origin !== 'http://127.0.0.1:4173') external.push(request.url()); });
  await page.goto('/');
  await page.getByRole('button', { name: 'Run import' }).click();
  await expect(page.locator('#storage-status')).toHaveAttribute('data-result', 'import-passed');
  await page.reload();
  const count = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('kuki-floor-spike', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('rows', 'readonly');
      const request = tx.objectStore('rows').count();
      tx.oncomplete = () => { open.result.close(); resolve(request.result); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  expect(count).toBe(64);
  await page.getByRole('button', { name: 'Run import' }).click();
  await page.getByRole('button', { name: 'Test rollback' }).click();
  await expect(page.locator('#storage-status')).toHaveAttribute('data-result', 'rollback-passed');
  expect(external).toEqual([]);
});

test('Floor-device spike prepares the PNG before a simulated share tap', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = (data) => {
      window.simulatedShare = { size: data.files[0].size, type: data.files[0].type };
      return Promise.resolve();
    };
  });
  await page.goto('/');
  await expect(page.locator('#share-status')).toHaveAttribute('data-result', 'ready');
  await page.getByRole('button', { name: 'Share test image' }).click();
  expect(await page.evaluate(() => window.simulatedShare)).toMatchObject({ type: 'image/png' });
  expect((await page.evaluate(() => window.simulatedShare)).size).toBeGreaterThan(0);
});

for (const width of [390, 1280]) {
  test(`Floor-device spike fits ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByRole('heading', { name: 'Test this device' })).toBeVisible();
  });
}
