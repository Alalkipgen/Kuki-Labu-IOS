import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`setlist text and file import, then share at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData(); const entry = rows.entries[0];
    await installFixture(page); await page.goto('/saved');
    await page.getByRole('button', { name: strings.setlists_title, exact: true }).click();
    const screen = page.locator('.setlists');
    await screen.getByRole('button', { name: strings.setlists_import, exact: true }).click();
    const paste = screen.getByLabel(strings.setlist_import_hint);
    await paste.fill('not json'); await screen.getByRole('button', { name: strings.setlist_import_ok, exact: true }).click();
    await expect(screen.getByRole('alert')).toHaveText(strings.setlist_import_failed);
    const content = JSON.stringify({ name: 'Synthetic import', entries: [{ book: entry.bookId, number: entry.number }, { book: 'missing', number: 12 }] });
    await paste.fill(content); await screen.getByRole('button', { name: strings.setlist_import_ok, exact: true }).click();
    await expect(screen.getByRole('status')).toContainText('Synthetic import');
    await expect(screen.getByRole('status')).toContainText('1 not in the book data');
    await screen.getByLabel(strings.web_setlist_file).setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ name: 'File import', entries: [{ book: entry.bookId, number: entry.number }] })) });
    await expect(screen.getByRole('status')).toContainText('File import');
    await screen.getByRole('button', { name: 'Synthetic import', exact: true }).click();
    await expect(screen.getByRole('status')).toHaveCount(0);
    await expect(screen.locator('.entries li')).toHaveCount(2);
    await expect(screen.getByText(formatString('reader_not_found', 'missing', 12))).toBeVisible();
    const download = page.waitForEvent('download');
    await screen.getByRole('button', { name: strings.setlist_share, exact: true }).click();
    const result = await download;
    expect(result.suggestedFilename()).toBe('setlist.json');
    const path = await result.path(); expect(path).toBeTruthy();
    const output = JSON.parse(await readFile(path!, 'utf8'));
    expect(output).toEqual({ name: 'Synthetic import', entries: [{ book: entry.bookId, number: entry.number }, { book: 'missing', number: 12 }] });
    const sizes = await screen.locator('button').evaluateAll((nodes) => nodes.map((node) => { const rect = node.getBoundingClientRect(); return { width: rect.width, height: rect.height }; }));
    expect(sizes.every((size) => size.width >= 44 && size.height >= 44)).toBe(true);
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`native share cancellation and stale banner at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.reject(new DOMException('cancelled', 'AbortError')) });
    });
    await installFixture(page); await page.goto('/saved');
    await page.getByRole('button', { name: strings.setlists_title, exact: true }).click();
    const screen = page.locator('.setlists');
    await screen.getByLabel(strings.setlists_name_label).fill('Synthetic list');
    await screen.getByRole('button', { name: strings.setlists_create, exact: true }).click();
    await screen.getByRole('button', { name: strings.setlist_share, exact: true }).click();
    await expect(screen.getByRole('alert')).toHaveCount(0);
    // An actual failure is surfaced, but must not leak back into overview or another list.
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) }));
    await screen.getByRole('button', { name: strings.setlist_share, exact: true }).click();
    await expect(screen.getByRole('alert')).toHaveText(strings.web_setlist_share_failed);
    await screen.getByRole('button', { name: strings.settings_back, exact: true }).click();
    await expect(screen.getByRole('alert')).toHaveCount(0);
    await screen.getByRole('button', { name: 'Synthetic list', exact: true }).click();
    await expect(screen.getByRole('alert')).toHaveCount(0);
  });
}
