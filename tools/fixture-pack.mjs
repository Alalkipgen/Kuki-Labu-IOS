#!/usr/bin/env node
// Fixture build data: Android's synthetic fixture, packed by the pinned pack_data.py and sealed
// and signed with keys made for this one run (W-6, W-16). It refuses anything but the fixture.
import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { seal } from './seal.mjs';

const upstream = fileURLToPath(new URL('../.upstream/android/', import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value));

// The web app imports only settled, proofread release packs. The fixture declares neither, so a
// temporary copy of this synthetic data is marked as such; the fetched files stay untouched.
function releaseCopy(into) {
  cpSync(join(upstream, 'fixtures/data'), join(into, 'data'), { recursive: true });
  const manifest = readJson(join(into, 'data/manifest.json'));
  if (manifest.fixture !== true) throw new Error('only the synthetic fixture may be marked as released');
  for (const book of manifest.books) book.rightsStatus = 'owner-decision';
  writeJson(join(into, 'data/manifest.json'), manifest);
  for (const { id } of manifest.books) {
    const folder = join(into, 'data/books', id);
    writeJson(join(folder, 'book.json'), { ...readJson(join(folder, 'book.json')), rightsStatus: 'owner-decision' });
    for (const name of readdirSync(join(folder, 'songs'))) {
      const path = join(folder, 'songs', name);
      writeJson(path, { ...readJson(path), proofread: 1 });
    }
  }
}

export function buildFixtureData() {
  const work = mkdtempSync(join(tmpdir(), 'kuki-fixture-'));
  try {
    releaseCopy(work);
    const output = join(work, 'hymns-pack.json');
    const packed = spawnSync('python3', ['tool/pack_data.py', '--release', '--output', output],
      { cwd: upstream, encoding: 'utf8', env: { ...process.env, KUKI_DATA_ROOT: work } });
    if (packed.status !== 0) throw new Error(`fixture packing failed\n${packed.stdout}${packed.stderr}`);
    const json = readFileSync(output);
    const pack = JSON.parse(json);
    const keyId = 'fixture';
    const packKey = randomBytes(32);
    const { dataVersion, contentHash, packMode } = pack;
    const sealed = seal(json, packKey, { keyId, dataVersion, contentHash, packMode });
    const manifest = Buffer.from(JSON.stringify({
      schema: 1, channel: 'web', packFormat: 2, keyId, dataVersion, contentHash, packMode,
      songCount: pack.songs.length,
      books: pack.books.map((book) => ({ id: book.id, title: book.title, hymns: book.entries.length })),
      tag: `data-v${dataVersion}`, file: `hymns-v${dataVersion}-${contentHash.slice(0, 8)}.klp`,
      size: sealed.length, sha256: createHash('sha256').update(sealed).digest('hex'),
      minAppVersionCode: 0, publishedAt: null,
    }));
    const signer = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const signature = Buffer.from(sign('sha256', manifest, signer.privateKey).toString('base64'));
    const trust = { keyId, packKey: packKey.toString('base64'),
      publicKey: signer.publicKey.export({ type: 'spki', format: 'der' }).toString('base64') };
    return { manifest, signature, pack: sealed, trust };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function main(out) {
  const data = buildFixtureData();
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const { file } = JSON.parse(data.manifest);
  writeFileSync(join(out, 'manifest.json'), data.manifest);
  writeFileSync(join(out, 'manifest.json.sig'), data.signature);
  writeFileSync(join(out, file), data.pack);
  writeJson(join(out, 'trust.json'), data.trust);
  console.log(`fixture data: ${file}, ${data.pack.length} bytes -> ${out}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(fileURLToPath(new URL('../dist/fixture-data/', import.meta.url)));
}
