import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`backup save and restore stays local at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/settings');
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result, tx = db.transaction(['favourites', 'settings'], 'readwrite');
        tx.objectStore('favourites').put({ bookId: 'synthetic-book', number: 1, addedAt: 10 });
        tx.objectStore('settings').put(23, 'reader_custom_text_size_sp');
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await page.getByRole('button', { name: strings.settings_backup_save, exact: true }).click();
    const saveSheet = page.getByRole('dialog', { name: strings.settings_backup_save });
    const downloadPromise = page.waitForEvent('download');
    await saveSheet.getByRole('button', { name: strings.settings_backup_save }).click();
    const download = await downloadPromise;
    const path = await download.path(); expect(path).toBeTruthy();
    const file = await readFile(path!); const contents = JSON.parse(file.toString());
    expect(contents.favourites).toEqual([{ book: 'synthetic-book', number: 1, addedAt: 10 }]);
    expect(contents.settings.reader_custom_text_size_sp).toBe(23);
    await expect(page.getByRole('status')).toHaveText(strings.backup_saved);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result, tx = db.transaction(['favourites', 'settings'], 'readwrite');
        tx.objectStore('favourites').clear(); tx.objectStore('settings').clear();
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    const input = page.getByLabel(strings.settings_backup_restore);
    await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await expect(page.getByRole('alert')).toHaveText(strings.backup_not_a_backup);
    await input.setInputFiles({ name: 'synthetic-backup.json', mimeType: 'application/json', buffer: file });
    const restoreSheet = page.getByRole('dialog', { name: strings.backup_restore_title });
    await expect(restoreSheet).toContainText('1 favourite');
    await expect(restoreSheet).toContainText(strings.backup_holds_settings);
    await restoreSheet.getByRole('button', { name: strings.backup_restore_action, exact: true }).click();
    await expect(page.getByRole('status')).toContainText('1 favourite');
    await page.getByRole('button', { name: strings.settings_text_spacing }).click();
    await expect(page.locator('#reader-size')).toHaveValue('23');
    await page.goto('/saved');
    await expect(page.locator('.saved li')).toHaveCount(1);
    await expect(page.locator('.saved li')).toContainText('synthetic-book');
  });
}
