// Reader checks use the pinned synthetic fixture only.
import { expect, test, type Page } from '@playwright/test';
import { display } from '../src/domain/titleCase.ts';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

async function setFullChorus(page: Page, value: boolean) {
  await page.evaluate((setting) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-user');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction('settings', 'readwrite');
      transaction.objectStore('settings').put(setting, 'repeat_chorus_full');
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onabort = () => reject(transaction.error);
    };
  }), value);
}

test('opens a fixture entry and returns to the library', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
  expect(entry).toBeTruthy();
  const song = songs.get(entry!.songId)!;
  await installFixture(page);
  await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
  await expect(page.locator('article').getByRole('heading', { level: 1 })).toHaveText(display(song.title));
  await expect(page.locator(`[data-line=${JSON.stringify(song.verses[0][0])}]`).first()).toBeVisible();
  await page.getByRole('button', { name: strings.reader_back }).click();
  await expect(page).toHaveURL('/');
});

test('a missing entry gives a local load error', async ({ page }) => {
  await installFixture(page);
  await page.goto('/reader/synthetic/99999');
  await expect(page.getByRole('alert')).toContainText('synthetic 99999');
});

test('repeated fixture choruses are full by default', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const entry = rows.entries.find((item) => {
    const song = songs.get(item.songId);
    return song?.chorus?.length && song.verses.length > 1 && song.chorusAfterEachVerse;
  });
  expect(entry).toBeTruthy();
  const song = songs.get(entry!.songId)!;
  await installFixture(page);
  await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
  await expect(page.locator('section.chorus')).toHaveCount(song.verses.length);
  await expect(page.getByRole('button', { name: strings.reader_chorus_show })).toHaveCount(0);
});

test('repeated fixture choruses expand and fold', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const entry = rows.entries.find((item) => {
    const song = songs.get(item.songId);
    return song?.chorus?.length && song.verses.length > 1 && song.chorusAfterEachVerse;
  });
  expect(entry).toBeTruthy();
  await installFixture(page);
  await setFullChorus(page, false);
  await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
  const show = page.getByRole('button', { name: strings.reader_chorus_show }).first();
  await expect(show).toBeVisible();
  await show.click();
  const fold = page.getByRole('button', { name: strings.reader_chorus_fold }).first();
  await expect(fold).toBeVisible();
  await fold.click();
  await expect(page.getByRole('button', { name: strings.reader_chorus_show }).first()).toBeVisible();
});

test('a route change shows the latest requested entry', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const first = rows.entries[0];
  const second = rows.entries.find((item) => item.songId !== first.songId);
  expect(second).toBeTruthy();
  await installFixture(page);
  await page.goto(`/reader/${first.bookId}/${first.number}`);
  await page.evaluate((path) => {
    history.pushState({ kl: true }, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/reader/${second!.bookId}/${second!.number}`);
  await expect(page.locator('article').getByRole('heading', { level: 1 })).toHaveText(display(songs.get(second!.songId)!.title));
});

test('the reader number opens the existing keypad', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const first = rows.entries[0];
  const next = rows.entries.find((item) => item.bookId === first.bookId && item.number !== first.number);
  expect(next).toBeTruthy();
  await installFixture(page);
  await page.goto(`/reader/${first.bookId}/${first.number}`);
  await page.getByRole('button', { name: formatString('reader_number_go_to', first.number) }).click();
  const dialog = page.getByRole('dialog', { name: strings.jump_number_title });
  for (const digit of String(next!.number)) await dialog.getByRole('button', { name: digit, exact: true }).click();
  await dialog.getByRole('button', { name: strings.jump_open }).click();
  await expect(page).toHaveURL(`/reader/${next!.bookId}/${next!.number}`);
  await expect(page.locator('article').getByRole('heading', { level: 1 })).toHaveText(display(songs.get(next!.songId)!.title));
});
