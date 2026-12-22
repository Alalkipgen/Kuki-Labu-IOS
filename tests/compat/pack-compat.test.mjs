// Sealed pack: Android's PackSeal.java at the pin and this repo open each other's packs.
// Throw-away keys and synthetic content only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { hymnsSchema, openDatabase } from '../../src/data/db.ts';
import { importUpdate, loadCorpus } from '../../src/data/importer.ts';
import { openPack } from '../../src/data/packOpen.ts';
import { buildFixtureData } from '../../tools/fixture-pack.mjs';
import { headerJson, seal } from '../../tools/seal.mjs';

const root = resolve(import.meta.dirname, '../..');
const tool = join(root, '.upstream/android/tool/PackSeal.java');
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
const header = { keyId: 'fixture', dataVersion: 12, contentHash: 'ef'.repeat(32), packMode: 'release' };
const json = JSON.stringify({ text: 'zzörk plim — 𝄞 \u0000 \u2028', filler: randomBytes(200_000).toString('base64') });
const sealArgs = ['--key-id', header.keyId, '--data-version', String(header.dataVersion),
  '--content-hash', header.contentHash, '--pack-mode', header.packMode];

function withTemp(work) {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'compat-'));
    try { await work((name) => join(dir, name)); } finally { rmSync(dir, { recursive: true, force: true }); }
  };
}
const run = (key, ...args) => spawnSync(java, [tool, ...args], { env: { ...process.env, PACK_KEY: key }, encoding: 'utf8' });
function ok(result) {
  assert.equal(result.status, 0, result.error?.message ?? result.stderr);
  return result.stdout.trim();
}

test('the app opens a pack sealed by PackSeal.java', withTemp(async (path) => {
  const key = execFileSync(java, [tool, 'keygen-pack'], { encoding: 'utf8' }).trim();
  writeFileSync(path('in.json'), json);
  ok(run(key, 'seal', '--key-env', 'PACK_KEY', ...sealArgs, path('in.json'), path('java.klp')));
  const opened = await openPack(readFileSync(path('java.klp')), Buffer.from(key, 'base64'), 'fixture');
  assert.equal(opened.json, json);
  assert.deepEqual(opened.header, { format: 2, ...header });
  const fallback = await openPack(readFileSync(path('java.klp')), Buffer.from(key, 'base64'), 'fixture', { decompression: null });
  assert.equal(fallback.json, json);
  await assert.rejects(openPack(readFileSync(path('java.klp')), randomBytes(32), 'fixture'), /integrity/);
}));

test('PackSeal.java opens a pack sealed by tools/seal.mjs', withTemp(async (path) => {
  const raw = randomBytes(32);
  const key = raw.toString('base64');
  const sealed = seal(Buffer.from(json), raw, header);
  writeFileSync(path('node.klp'), sealed);
  assert.equal(ok(run(key, 'header', path('node.klp'))), headerJson(header));
  assert.equal(ok(run(key, 'open', '--key-env', 'PACK_KEY', path('node.klp'), path('out.json'))), headerJson(header));
  assert.equal(readFileSync(path('out.json'), 'utf8'), json);
  const changed = Buffer.from(sealed);
  changed[changed.length - 1] ^= 1;
  writeFileSync(path('changed.klp'), changed);
  assert.equal(run(key, 'open', '--key-env', 'PACK_KEY', path('changed.klp'), path('bad.json')).status, 1);
}));

test('the fixture build data imports; its keys change every build and the fixture is untouched', async () => {
  const { manifest, signature, pack, trust } = buildFixtureData();
  const db = await openDatabase(hymnsSchema, new IDBFactory());
  const imported = await importUpdate(db, { manifest, signature, pack },
    { publicKey: trust.publicKey, keyId: trust.keyId, packKey: Buffer.from(trust.packKey, 'base64') }, 1);
  assert.equal(imported.kind, 'imported', imported.reason);
  const stored = await loadCorpus(db);
  assert.deepEqual(stored.books.map((book) => book.id), JSON.parse(manifest).books.map((book) => book.id));
  assert.ok(stored.records.length > 0);
  db.close();
  assert.notEqual(buildFixtureData().trust.packKey, trust.packKey);
  const fixture = readFileSync(join(root, '.upstream/android/fixtures/data/manifest.json'), 'utf8');
  assert.ok(!fixture.includes('owner-decision'));
});
