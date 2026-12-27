// Where "Update ready" sits (docs/DESIGN.md §9, W-145). The dev server runs the real app; the test
// offers an update through the app state, as main.ts does when a new service worker waits.
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

let server: ViteDevServer;
let base: string;
test.beforeAll(async () => {
  server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  base = `http://127.0.0.1:${address.port}`;
});
test.afterAll(async () => { await server?.close(); });

type Box = { x: number; y: number; width: number; height: number };
const box = async (locator: Locator): Promise<Box> => (await locator.boundingBox())!;
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

async function open(browser: Browser, width: number, height: number): Promise<Page> {
  const page = await (await browser.newContext({ baseURL: base, viewport: { width, height }, reducedMotion: 'reduce' })).newPage();
  await installFixture(page);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-boot', 'ready');
  await expect(page.locator('[data-row]').first()).toBeVisible();
  const state = '/src/state/app.svelte.ts';
  await page.evaluate(async (url) => { (await import(/* @vite-ignore */ url)).app.offerUpdate(() => {}); }, state);
  return page;
}

for (const [width, height] of [[320, 568], [375, 667]]) {
  test(`${width}px: Library lifts the prompt 12px over # and the list scrolls clear of it`, async ({ browser }) => {
    const page = await open(browser, width, height);
    const prompt = page.getByRole('status').filter({ hasText: strings.web_update_ready });
    await expect(prompt).toHaveCount(1);
    const [card, jump, tabs] = [await box(prompt), await box(page.locator('.jump')), await box(page.locator('nav'))];
    expect(jump.y - (card.y + card.height)).toBeCloseTo(12, 0);
    expect(overlap(card, jump)).toBe(0);
    expect(overlap(card, tabs)).toBe(0);
    for (const button of await page.locator('.header button, header button').all()) expect(overlap(card, await box(button))).toBe(0);
    await page.locator('.list').evaluate((list) => { list.scrollTop = list.scrollHeight; });
    const last = await box(page.locator('[data-row]').last());
    expect(last.y + last.height).toBeLessThanOrEqual(card.y);
    await page.context().close();
  });

  test(`${width}px: the reader shows it once, 8px over the dock, and not in Focus mode`, async ({ browser }) => {
    const page = await open(browser, width, height);
    await page.locator('[data-row]').first().click();
    const dock = page.locator('.dock');
    await expect(dock).toBeVisible();
    const prompt = page.getByRole('status').filter({ hasText: strings.web_update_ready });
    await expect(prompt).toHaveCount(1);
    const [card, bar] = [await box(prompt), await box(dock)];
    expect(bar.y - (card.y + card.height)).toBeCloseTo(8, 0);
    expect(overlap(card, bar)).toBe(0);
    for (const button of await page.locator('header button').all()) expect(overlap(card, await box(button))).toBe(0);
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(prompt).toBeHidden();
    await page.getByRole('button', { name: strings.reader_focus_exit }).click();
    await expect(prompt).toBeVisible();
    await page.context().close();
  });
}
