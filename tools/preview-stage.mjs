#!/usr/bin/env node
// Preview staging for .github/workflows/preview.yml only (W-130): the synthetic fixture, sealed
// with a key made for this run, goes into dist/pack/. The built app cannot download it (no trust
// config, production origin guard), so the preview's index.html also gets a script that installs
// the same opened fixture into the browser, as the browser tests do. Never used by production.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hymnsSchema } from '../src/data/db.ts';
import { openPack } from '../src/data/packOpen.ts';
import { deriveCorpus, indexKey, parsePack } from '../src/domain/packContent.ts';
import { buildFixtureData } from './fixture-pack.mjs';

const SCRIPT = '<script src="/preview/seed.js"></script>';

export async function stagePreview(dist) {
  const indexPath = join(dist, 'index.html');
  if (!existsSync(indexPath)) throw new Error(`${dist} holds no built app`);
  // Cloudflare Pages serves index.html for every unknown path only while there is no 404.html.
  if (existsSync(join(dist, '404.html'))) throw new Error('a 404.html would break deep links');
  const index = readFileSync(indexPath, 'utf8');
  if (index.includes(SCRIPT) || index.split('</body>').length !== 2) throw new Error('unexpected index.html');

  // buildFixtureData refuses anything but Android's synthetic fixture.
  const { manifest, signature, pack, trust } = buildFixtureData();
  const opened = await openPack(pack, Buffer.from(trust.packKey, 'base64'), trust.keyId);
  const content = parsePack(opened.json);
  const { dataVersion, contentHash, packMode, keyId } = opened.header;
  const meta = { dataVersion, contentHash, keyId, packMode, importedAt: 0, indexKey: indexKey(contentHash),
    normalization: content.normalization };

  // The keys stay here: trust.json is never written into dist/.
  mkdirSync(join(dist, 'pack'), { recursive: true });
  writeFileSync(join(dist, 'pack/manifest.json'), manifest);
  writeFileSync(join(dist, 'pack/manifest.json.sig'), signature);
  writeFileSync(join(dist, 'pack', JSON.parse(manifest).file), pack);

  mkdirSync(join(dist, 'preview'), { recursive: true });
  writeFileSync(join(dist, 'preview/hymns.json'), JSON.stringify(
    { db: { name: hymnsSchema.name, version: hymnsSchema.version }, meta, rows: deriveCorpus(content) }));
  copyFileSync(new URL('./preview-seed.js', import.meta.url), join(dist, 'preview/seed.js'));
  writeFileSync(indexPath, index.replace('</body>', `  ${SCRIPT}\n  </body>`));
  return { hymns: content.songs.length, trust };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dist = process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url));
  const { hymns } = await stagePreview(dist);
  console.log(`preview: ${hymns} synthetic fixture hymns staged in ${dist}`);
}
