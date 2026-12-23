import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`local backup reminder and preference at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/settings');
    await expect(page.getByLabel(strings.web_backup_reminder_enabled)).toBeEnabled();
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction(['favourites', 'settings'], 'readwrite');
        tx.objectStore('favourites').put({ bookId: 'synthetic-book', number: 1, addedAt: 10 });
        tx.objectStore('settings').put({ enabled: true, saved: null, dirtySince: Date.now() - 31 * 86400000, lastBackup: null }, 'web_backup_reminder');
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto('/saved');
    const card = page.getByRole('region', { name: strings.web_backup_reminder_title });
    await expect(card).toBeVisible();
    const action = card.getByRole('button', { name: strings.settings_backup_save });
    const box = await action.boundingBox(); expect(box).not.toBeNull(); expect(box!.height).toBeGreaterThanOrEqual(44);
    await action.click();
    const toggle = page.getByLabel(strings.web_backup_reminder_enabled);
    await expect(toggle).toBeChecked(); await toggle.click(); await expect(toggle).not.toBeChecked();
    await page.reload(); await expect(toggle).not.toBeChecked();
    await page.goto('/saved'); await expect(card).toHaveCount(0);
    await page.goto('/settings'); await toggle.click(); await expect(toggle).toBeChecked();
    await page.goto('/saved'); await expect(card).toBeVisible();
    await action.click();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.reject(new DOMException('cancelled', 'AbortError')) });
    });
    await page.getByRole('button', { name: strings.settings_backup_save, exact: true }).click();
    const sheet = page.getByRole('dialog', { name: strings.settings_backup_save });
    await sheet.getByRole('button', { name: strings.settings_backup_save }).click();
    await expect(sheet).toHaveCount(0);
    await page.goto('/saved'); await expect(card).toBeVisible();
    await action.click();
    await page.getByRole('button', { name: strings.settings_backup_save, exact: true }).click();
    const download = page.waitForEvent('download'); await sheet.getByRole('button', { name: strings.settings_backup_save }).click(); await download;
    await expect(page.getByRole('status')).toHaveText(strings.backup_saved);
    await page.goto('/saved'); await expect(card).toHaveCount(0);
  });
}
