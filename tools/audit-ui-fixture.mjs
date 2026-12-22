// Gate-owned setup for the production screen gates (docs/AUDIT.md, W-64): Home Screen mode and
// the synthetic fixture installed in the built app.
import { expect } from '@playwright/test';
import { hymnsSchema } from '../src/data/db.ts';
import { openPack } from '../src/data/packOpen.ts';
import { deriveCorpus, indexKey, parsePack } from '../src/domain/packContent.ts';
import { buildFixtureData } from './fixture-pack.mjs';

export async function fixtureData() {
  const { pack, trust } = buildFixtureData();
  const opened = await openPack(pack, Buffer.from(trust.packKey, 'base64'), trust.keyId);
  const content = parsePack(opened.json);
  const { dataVersion, contentHash, packMode, keyId } = opened.header;
  const meta = { dataVersion, contentHash, keyId, packMode, importedAt: 0, indexKey: indexKey(contentHash),
    normalization: content.normalization };
  return { meta, rows: deriveCorpus(content) };
}

export async function installFixture(page) {
  // The Home Screen app shows the real screens; a browser tab shows the install guide.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }));
  const { meta, rows } = await fixtureData();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-boot', 'ready');
  await page.evaluate(({ name, version, meta, rows }) => new Promise((done, fail) => {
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
}
