import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`history records opens and groups local days at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData();
    expect(rows.entries.length).toBeGreaterThanOrEqual(3);
    const [today, yesterday, earlier] = rows.entries;
    await installFixture(page);
    await page.goto(`/reader/${today.bookId}/${today.number}`);
    await expect(page.locator('article.page')).toBeVisible();
    await expect.poll(() => page.evaluate((entry) => new Promise<boolean>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result; const get = db.transaction('history').objectStore('history').get([entry.bookId, entry.number]);
        get.onsuccess = () => { resolve(!!get.result); db.close(); }; get.onerror = () => reject(get.error); };
    }), today)).toBe(true);
    await page.evaluate(([a, b]) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result, tx = db.transaction('history', 'readwrite'), store = tx.objectStore('history');
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const previous = new Date(start); previous.setDate(previous.getDate() - 1);
        const old = new Date(start); old.setDate(old.getDate() - 3);
        store.put({ bookId: a.bookId, number: a.number, viewedAt: previous.getTime() });
        store.put({ bookId: b.bookId, number: b.number, viewedAt: old.getTime() });
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    }), [yesterday, earlier]);
    await page.goto('/saved'); await page.getByRole('button', { name: strings.history_title }).click();
    for (const label of [strings.history_today, strings.history_yesterday, strings.history_earlier]) await expect(page.getByRole('heading', { name: label })).toBeVisible();
    await expect(page.locator('.history li')).toHaveCount(3);
    const sizes = await page.locator('.history button').evaluateAll((controls) => controls.map((control) => { const rect = control.getBoundingClientRect(); return { width: rect.width, height: rect.height }; }));
    expect(sizes.every((rect) => rect.width >= 44 && rect.height >= 44)).toBe(true);
    await page.getByRole('button', { name: strings.history_clear }).click();
    await expect(page.getByRole('heading', { name: strings.history_empty_title })).toBeVisible();
    await page.locator('.history').getByRole('button', { name: strings.undo }).click();
    await expect(page.locator('.history li')).toHaveCount(3);
    await page.locator('.history a').first().click();
    await expect(page).toHaveURL(`/reader/${today.bookId}/${today.number}`);
  });
}
