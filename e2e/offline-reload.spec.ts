// Offline cold start (docs/PLAN.md Phase 2 exit): with the synthetic fixture installed, the app
// reloads and boots from the service worker and IndexedDB while the network is off.
import { expect, test } from '@playwright/test';
import { hymnsSchema } from '../src/data/db.ts';
import { openPack } from '../src/data/packOpen.ts';
import { deriveCorpus, indexKey, parsePack } from '../src/domain/packContent.ts';
import { buildFixtureData } from '../tools/fixture-pack.mjs';

async function fixtureCorpus() {
  const { pack, trust } = buildFixtureData();
  const opened = await openPack(pack, Buffer.from(trust.packKey, 'base64'), trust.keyId);
  const content = parsePack(opened.json)!;
  const { dataVersion, contentHash, packMode, keyId } = opened.header;
  const meta = { dataVersion, contentHash, keyId, packMode, importedAt: 0, indexKey: indexKey(contentHash),
    normalization: content.normalization };
  return { meta, rows: deriveCorpus(content)! };
}

test('the app boots offline with the installed fixture hymns', async ({ page, context }) => {
  const { meta, rows } = await fixtureCorpus();
  const hymns = String(rows.search.length);
  expect(rows.search.length).toBeGreaterThan(0);
  const html = page.locator('html');

  // The Home Screen app; a browser tab gets the install guide.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }));
  await page.goto('/');
  await expect(html).toHaveAttribute('data-style', 'LIQUID_GLASS');
  await expect(page.getByRole('heading', { level: 1, name: 'Kuki Labu' })).toBeVisible();
  await expect(html).toHaveAttribute('data-boot', 'ready');
  await expect(html).toHaveAttribute('data-hymns', '0');
  // The download screen does not exist yet, so the test installs the rows itself.
  await page.evaluate(({ name, version, meta, rows }) => new Promise<void>((done, fail) => {
    const open = indexedDB.open(name, version);
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['meta', ...Object.keys(rows)], 'readwrite');
      tx.objectStore('meta').put(meta, 'current');
      for (const [store, items] of Object.entries(rows)) {
        for (const item of items) tx.objectStore(store).put(item);
      }
      tx.oncomplete = () => { db.close(); done(); };
      tx.onabort = () => fail(tx.error);
    };
  }), { name: hymnsSchema.name, version: hymnsSchema.version, meta, rows });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
  });

  await context.setOffline(true);
  const reload = await page.reload();
  expect(reload?.fromServiceWorker()).toBe(true);
  await expect(page.getByRole('heading', { level: 1, name: 'Kuki Labu' })).toBeVisible();
  await expect(html).toHaveAttribute('data-boot', 'ready');
  await expect(html).toHaveAttribute('data-hymns', hymns);

  // Any screen path starts the same app.
  await page.goto('/saved');
  await expect(html).toHaveAttribute('data-hymns', hymns);

  // Hymn data paths are left to the network, which is off, and nothing but the shell is cached.
  const result = await page.evaluate(async () => {
    const answered = await Promise.all(['/pack/manifest.json', '/Pack/manifest.json']
      .map((path) => fetch(path).then(() => true, () => false)));
    const cached: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) cached.push(new URL(request.url).pathname);
    }
    return { answered, cached };
  });
  expect(result.answered).toEqual([false, false]);
  const install = ['/', '/manifest.webmanifest', '/icons/icon-512.png'];
  expect(result.cached).toEqual(expect.arrayContaining(install));
  expect(result.cached.filter((path) => !install.includes(path) && !path.startsWith('/assets/'))).toEqual([]);
});
