// Component exercise with a test-only adapter; no hymn network is involved.
import { expect, test } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { strings } from '../src/strings.gen.ts';

let server: ViteDevServer;
let base: string;
test.beforeAll(async () => {
  server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  base = `http://127.0.0.1:${address.port}/e2e/fixtures/library-empty.html`;
});
test.afterAll(async () => { await server?.close(); });

test('empty Library: idle, busy, error, retry and immediate imported books', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/pack/')) requests.push(request.url()); });
  await page.goto(`${base}?mode=busy`);
  await expect(page.getByText(strings.library_no_books)).toBeVisible();
  const button = page.getByRole('button', { name: strings.web_library_download });
  await expect(button).toBeEnabled();
  expect(await page.evaluate(() => (window as any).libraryTest.checks)).toBe(0);
  await button.click();
  await expect(button).toBeDisabled();
  const size = await button.boundingBox();
  expect(size?.height).toBeGreaterThanOrEqual(44);
  await button.evaluate((element: HTMLButtonElement) => element.click());
  await expect(page.locator('.empty-download').getByRole('status')).toHaveText(strings.web_library_downloading);
  expect(await page.evaluate(() => (window as any).libraryTest.checks)).toBe(1);
  await page.evaluate(() => { (window as any).libraryTest.mode = 'error'; (window as any).libraryTest.finish(); });
  await expect(page.getByRole('alert')).toHaveText(strings.web_library_download_failed);
  const retry = page.getByRole('button', { name: strings.web_library_retry });
  await expect(retry).toBeEnabled();
  await page.evaluate(() => { (window as any).libraryTest.mode = 'success'; });
  await retry.click();
  await expect(page.getByRole('button', { name: 'Synthetic book' })).toBeVisible();
  expect(await page.evaluate(() => (window as any).libraryTest.installs)).toBe(1);
  expect(requests).toEqual([]);
});

test('empty Library: unavailable and up-to-date results do not install', async ({ page }) => {
  await page.goto(`${base}?mode=unavailable`);
  await page.getByRole('button', { name: strings.web_library_download }).click();
  await expect(page.locator('.empty-download').getByRole('status')).toHaveText(strings.web_hymn_unavailable);
  await expect(page.getByRole('button', { name: strings.web_library_download })).toBeDisabled();
  expect(await page.evaluate(() => (window as any).libraryTest.installs)).toBe(0);
  await page.goto(`${base}?mode=upToDate`);
  await page.getByRole('button', { name: strings.web_library_download }).click();
  await expect(page.locator('.empty-download').getByRole('status')).toHaveText(strings.hymns_up_to_date);
  expect(await page.evaluate(() => (window as any).libraryTest.installs)).toBe(0);
});


test('fixture build: a fresh Home Screen app stays offline and reports unavailable', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/pack/')) requests.push(request.url()); });
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-boot', 'ready');
  await expect(page.getByText(strings.library_no_books)).toBeVisible();
  await page.getByRole('button', { name: strings.web_library_download }).click();
  // Scoped to the card: the app's own "Update ready" prompt is a status too and may show up.
  await expect(page.locator('.empty-download').getByRole('status')).toHaveText(strings.web_hymn_unavailable);
  expect(requests).toEqual([]);
});

test('empty Library card: clear of the status bar, a .panel, and inside 320px (W-144)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }));
  await page.goto('/');
  const card = page.locator('.empty-download');
  await expect(card.getByRole('heading', { name: strings.library_no_books })).toBeVisible();
  await expect(card).toHaveClass(/\bpanel\b/);
  expect(await card.evaluate((element) => getComputedStyle(element).marginTop)).toBe('16px');
  const button = card.getByRole('button', { name: strings.web_library_download });
  await button.click();
  await expect(button).toBeDisabled();
  for (const box of [await card.boundingBox(), await button.boundingBox()]) expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
