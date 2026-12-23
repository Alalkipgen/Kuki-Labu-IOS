import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`setlist run navigates and pauses auto-advance at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(45000);
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData(); const a = rows.entries[0], b = rows.entries.find((item) => item.bookId !== a.bookId) ?? rows.entries[1];
    await installFixture(page); await page.goto('/saved');
    await page.evaluate(([first, second]) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result, tx = db.transaction(['setlists', 'setlistItems', 'settings'], 'readwrite');
        tx.objectStore('setlists').put({ id: 10, name: 'Synthetic run', syncId: 'synthetic-run', createdAt: 1 });
        tx.objectStore('setlistItems').put({ setlistId: 10, bookId: first.bookId, number: first.number, position: 0 });
        tx.objectStore('setlistItems').put({ setlistId: 10, bookId: second.bookId, number: second.number, position: 1 });
        tx.objectStore('settings').put(true, 'setlist_auto_advance'); tx.objectStore('settings').put(30, 'auto_scroll_duration_sec');
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    }), [a, b]);
    await page.reload(); await page.getByRole('button', { name: strings.setlists_title, exact: true }).click();
    await page.getByRole('button', { name: 'Synthetic run', exact: true }).click();
    await page.getByRole('button', { name: strings.setlist_play, exact: true }).click();
    await expect(page).toHaveURL(`/reader/${a.bookId}/${a.number}?setlist=10`);
    await expect(page.getByText(formatString('reader_setlist_position', 'Synthetic run', 1, 2))).toBeVisible();
    const controls = await page.locator('.autoscroll button, .run-exit').evaluateAll((nodes) => nodes.map((node) => { const rect = node.getBoundingClientRect(); return { width: rect.width, height: rect.height }; }));
    expect(controls.every((rect) => rect.width >= 44 && rect.height >= 44)).toBe(true);
    await page.getByRole('button', { name: strings.reader_setlist_next }).click();
    await expect(page).toHaveURL(`/reader/${b.bookId}/${b.number}?setlist=10`);
    await page.getByRole('button', { name: strings.reader_prev, exact: true }).click();
    await expect(page).toHaveURL(`/reader/${a.bookId}/${a.number}?setlist=10`);
    await page.getByRole('button', { name: strings.reader_autoscroll_play }).click();
    await page.locator('.screen main').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(page.locator('.autoscroll .status')).toContainText('Next in', { timeout: 5000 });
    await page.locator('article.page h1').dispatchEvent('pointerdown');
    await expect(page.getByRole('button', { name: strings.reader_autoscroll_resume_play })).toBeVisible();
    await page.waitForTimeout(1100); await expect(page).toHaveURL(`/reader/${a.bookId}/${a.number}?setlist=10`);
    await page.getByRole('button', { name: strings.reader_autoscroll_resume_play }).click();
    await expect(page).toHaveURL(`/reader/${b.bookId}/${b.number}?setlist=10`, { timeout: 30000 });
    await expect(page.getByRole('button', { name: strings.reader_autoscroll_pause })).toBeVisible();
    // Leaving an auto-advanced setlist via NumberPad must not restart scrolling.
    await page.getByRole('button', { name: formatString('reader_number_go_to', b.number) }).click();
    const pad = page.getByRole('group', { name: strings.jump_number_title });
    for (const digit of String(b.number)) await pad.getByRole('button', { name: digit, exact: true }).click();
    await pad.getByRole('button', { name: strings.jump_open }).click();
    await expect(page).toHaveURL(`/reader/${b.bookId}/${b.number}`);
    await expect(page.getByRole('button', { name: strings.reader_autoscroll_play })).toBeVisible();
    await expect(page.getByRole('button', { name: strings.reader_autoscroll_pause })).toHaveCount(0);
  });
}
