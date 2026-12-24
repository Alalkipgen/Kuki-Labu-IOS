// Fonts on demand (docs/DESIGN.md §4): Inter is precached; a chosen preset's four weights are
// fetched from /fonts/, kept in the fonts-v1 cache and drawn again without the network.
import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

const state = (page: Page) => page.evaluate(async () => {
  const faces: string[] = [];
  document.fonts.forEach((face) => { if (face.status === 'loaded') faces.push(`${face.family.replace(/["']/g, '')} ${face.weight}`); });
  const cached = (await (await caches.open('fonts-v1')).keys()).map((request) => new URL(request.url).pathname).sort();
  const stored = await new Promise<unknown>((resolve, reject) => {
    const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
    open.onsuccess = () => { const db = open.result, get = db.transaction('settings').objectStore('settings').get('font_preset');
      get.onsuccess = () => { db.close(); resolve(get.result ?? null); }; get.onerror = () => reject(get.error); };
  });
  return { family: getComputedStyle(document.body).fontFamily.replace(/["']/g, ''), cached, stored, faces: faces.sort() };
});

test('a chosen font is downloaded, applied, kept and drawn again offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 480 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await installFixture(page); await page.goto('/settings');
  // Inter is the app's own font and needs no choosing.
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px Inter') && [...document.fonts].some((face) => face.family.includes('Inter') && face.status === 'loaded'))).toBe(true);
  expect((await state(page)).family).toMatch(/^Inter,/);

  const row = page.getByRole('button', { name: strings.settings_font });
  await expect(row).toContainText(strings.web_font_inter);
  await row.click();
  const sheet = page.getByRole('dialog', { name: strings.settings_font });
  await expect(sheet.getByRole('radio')).toHaveCount(20);
  await expect(sheet.getByRole('radio', { name: strings.web_font_inter })).toBeChecked();
  for (const box of await sheet.locator('label').evaluateAll((labels) => labels.map((label) => label.getBoundingClientRect().height))) {
    expect(box).toBeGreaterThanOrEqual(43.9);
  }
  expect(await sheet.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(1);

  // Plain clicks: a choice can settle (and close the sheet or revert) before check() looks.
  await sheet.getByRole('radio', { name: strings.web_font_lora }).click();
  await expect(sheet).toBeHidden();
  await expect(row).toContainText(strings.web_font_lora);
  const files = ['bold', 'medium', 'regular', 'semibold'].map((weight) => `/fonts/lora_${weight}.woff2`);
  const chosen = await state(page);
  expect(chosen.family).toMatch(/^kl_lora, Inter,/);
  expect(chosen.cached).toEqual(files);
  expect(chosen.stored).toBe('LORA');
  expect(chosen.faces.filter((face) => face.startsWith('kl_lora'))).toEqual(['kl_lora 400', 'kl_lora 500', 'kl_lora 600', 'kl_lora 700']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Offline, a reload draws the chosen font from its cache.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
  });
  await context.setOffline(true);
  await page.reload();
  await expect.poll(async () => (await state(page)).family).toMatch(/^kl_lora,/);

  // A font that cannot be fetched leaves the current one, and the sheet says why.
  await row.click();
  await sheet.getByRole('radio', { name: strings.web_font_roboto }).click();
  await expect(sheet.getByRole('alert')).toHaveText(strings.web_font_failed);
  await expect(sheet.getByRole('radio', { name: strings.web_font_lora })).toBeChecked();
  const kept = await state(page);
  expect(kept.family).toMatch(/^kl_lora,/);
  expect(kept.stored).toBe('LORA');
  expect(kept.cached).toEqual(files);

  // Inter needs no download.
  // It applies at once and closes the sheet.
  await sheet.getByRole('radio', { name: strings.web_font_inter }).click();
  await expect(sheet).toBeHidden();
  await expect.poll(async () => (await state(page)).family).toMatch(/^Inter,/);
  expect((await state(page)).stored).toBe('INTER');
});

test('a restored backup brings its font', async ({ page }) => {
  await installFixture(page); await page.goto('/settings');
  const backup = JSON.stringify({ app: 'kuki-labu', format: 1, createdAt: 0, settings: { font_preset: 'SERIF' } });
  await page.getByLabel(strings.settings_backup_restore).setInputFiles({ name: 'font.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  const sheet = page.getByRole('dialog', { name: strings.backup_restore_title });
  await sheet.getByRole('button', { name: strings.backup_restore_action, exact: true }).click();
  // Android's old name for Lora is kept as stored.
  await expect.poll(async () => (await state(page)).family).toMatch(/^kl_lora,/);
  expect((await state(page)).stored).toBe('SERIF');
  await expect(page.getByRole('button', { name: strings.settings_font })).toContainText(strings.web_font_lora);
});
