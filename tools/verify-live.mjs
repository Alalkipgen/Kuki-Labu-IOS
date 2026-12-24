#!/usr/bin/env node
// Verify with the same manifest and importer code the app uses. Never print pack content.
import 'fake-indexeddb/auto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { checkManifest } from '../src/data/manifest.ts';
import { importUpdate } from '../src/data/importer.ts';
import { openPack } from '../src/data/packOpen.ts';
import { openDatabase, hymnsSchema } from '../src/data/db.ts';

try {
const origin = 'https://kuki-labu.pages.dev';
const root = process.env.RUNNER_TEMP;
const encoded = process.env.WEB_PACK_KEY_B64 || '';
if (!root || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) throw Error('Missing runner directory or web key');
const packKey = Uint8Array.from(Buffer.from(encoded, 'base64'));
if (packKey.length !== 32) throw Error('Invalid web key');
const publicKey = (await readFile('upstream/keys/web-signing.pub', 'utf8')).trim();
const trust = { publicKey, keyId: 'web-1', packKey };
const version = JSON.parse(await readFile('package.json', 'utf8')).version;
const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
if (!parts || parts.slice(1).some(part => Number(part) > 99)) throw Error('Invalid app version');
const appVersion = Number(parts[1]) * 10000 + Number(parts[2]) * 100 + Number(parts[3]);
const temp = `${root}/web-release`;
await mkdir(temp, { recursive: true, mode: 0o700 });

async function get(name, limit, optional = false) {
  const res = await fetch(`${origin}/pack/${name}`, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(60000) });
  if (optional && res.status === 404) return null;
  if (!res.ok || !res.body) throw Error(`Resource unavailable: ${name}`);
  const chunks = []; let length = 0;
  for await (const chunk of res.body) { length += chunk.length; if (length > limit) throw Error('Resource too large'); chunks.push(chunk); }
  return new Uint8Array(Buffer.concat(chunks));
}
async function verify(prefix = '') {
  const manifest = await get(`${prefix}manifest.json`, 65536, !prefix);
  if (!manifest) return null;
  const signature = await get(`${prefix}manifest.json.sig`, 1024);
  const check = await checkManifest(manifest, signature, trust, { dataVersion: 0, contentHash: null }, appVersion);
  if (check.kind !== 'available') throw Error('Manifest signature or policy failed');
  const pack = await get(check.manifest.file, 8388608);
  const db = await openDatabase({ ...hymnsSchema, name: `verify-${crypto.randomUUID()}` });
  try {
    const result = await importUpdate(db, { manifest, signature, pack }, trust, appVersion);
    if (result.kind !== 'imported') throw Error('Pack verification failed');
  } finally { db.close(); }
  return { manifest, signature, pack, parsed: check.manifest };
}
async function writeAssets(x, dir) {
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/manifest.json`, x.manifest);
  await writeFile(`${dir}/manifest.json.sig`, x.signature);
  await writeFile(`${dir}/${x.parsed.file}`, x.pack);
}
const mode = process.argv[2];
if (mode === '--preflight') {
  const local = JSON.parse(await readFile(`${temp}/bundled.json`, 'utf8'));
  const live = await verify();
  if (!live) { console.log('No live web manifest; first release.'); process.exit(0); }
  if (local.dataVersion < live.parsed.dataVersion || (local.dataVersion === live.parsed.dataVersion && local.contentHash !== live.parsed.contentHash)) throw Error('Live data would be downgraded or replaced at the same version');
  await writeAssets(live, `${temp}/live`);
  const old = await openPack(live.pack, packKey, 'web-1');
  await writeFile(`${temp}/previous.json`, old.json, { mode: 0o600 });
  if (local.dataVersion === live.parsed.dataVersion) {
    await writeFile(`${temp}/reuse`, 'yes');
    // A repeated deployment must keep the prior version until the next data release.
    const marker = JSON.parse(new TextDecoder().decode(await get('previous-present.json', 128)));
    if (typeof marker.present !== 'boolean') throw Error('Previous pack marker invalid');
    if (marker.present) {
      const prev = await get('previous-manifest.json', 65536);
      const sig = await get('previous-manifest.json.sig', 1024);
      const check = await checkManifest(prev, sig, trust, { dataVersion: 0, contentHash: null }, appVersion);
      if (check.kind !== 'available' || check.manifest.dataVersion >= live.parsed.dataVersion) throw Error('Previous manifest invalid');
      const sealed = await get(check.manifest.file, 8388608);
      const db = await openDatabase({ ...hymnsSchema, name: `verify-${crypto.randomUUID()}` });
      try { if ((await importUpdate(db, { manifest: prev, signature: sig, pack: sealed }, trust, appVersion)).kind !== 'imported') throw Error('Previous pack invalid'); } finally { db.close(); }
      await mkdir(`${temp}/retained`, { recursive: true });
      await writeFile(`${temp}/retained/previous-manifest.json`, prev);
      await writeFile(`${temp}/retained/previous-manifest.json.sig`, sig);
      await writeFile(`${temp}/retained/${check.manifest.file}`, sealed);
    }
  }
  console.log(`Live dataVersion ${live.parsed.dataVersion}, contentHash ${live.parsed.contentHash}; signature valid.`);
} else if (mode === '--live') {
  const live = await verify();
  if (!live) throw Error('Live manifest missing');
  const expected = JSON.parse(await readFile('dist/pack/manifest.json', 'utf8'));
  if (live.parsed.dataVersion !== expected.dataVersion || live.parsed.contentHash !== expected.contentHash || live.parsed.sha256 !== expected.sha256) throw Error('Live deployment differs from staged assets');
  console.log(`Verified: dataVersion ${live.parsed.dataVersion}; songCount ${live.parsed.songCount}; keyId web-1; signature valid; sha256 ${live.parsed.sha256}; contentHash ${live.parsed.contentHash}; size ${live.parsed.size}.`);
} else throw Error('Use --preflight or --live');

} catch (err) {
  const safeMessages = new Set([
    'Missing runner directory or web key', 'Invalid web key', 'Invalid app version',
    'Resource too large', 'Manifest signature or policy failed', 'Pack verification failed',
    'Live data would be downgraded or replaced at the same version', 'Previous pack marker invalid',
    'Previous manifest invalid', 'Previous pack invalid', 'Live manifest missing',
    'Live deployment differs from staged assets', 'Use --preflight or --live',
  ]);
  console.error(err instanceof Error && safeMessages.has(err.message) ? err.message : 'Web release verification failed.');
  process.exitCode = 1;
}
