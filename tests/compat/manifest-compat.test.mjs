// Manifest signature: the app accepts what Android's PackSeal.java signs, and only that.
// Throw-away key pair and synthetic manifest only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkManifest } from '../../src/data/manifest.ts';

const tool = join(resolve(import.meta.dirname, '../..'), '.upstream/android/tool/PackSeal.java');
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
const HASH = 'bc'.repeat(32);

test('the app verifies a manifest signed by PackSeal.java', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'compat-'));
  try {
    const path = (name) => join(dir, name);
    const bytes = Buffer.from(JSON.stringify({ schema: 1, channel: 'web', packFormat: 2, keyId: 'fixture', dataVersion: 1,
      contentHash: HASH, packMode: 'release', songCount: 1, books: [{ id: 'aa', title: 'zzörk 𝄞', hymns: 1 }],
      tag: 'data-v1', file: `hymns-v1-${HASH.slice(0, 8)}.klp`, size: 10, sha256: HASH, minAppVersionCode: 0 }) + '\n');
    writeFileSync(path('manifest.json'), bytes);
    execFileSync(java, [tool, 'keygen-signing', path('private'), path('public')]);
    execFileSync(java, [tool, 'sign', '--key-env', 'SIGN_KEY', path('manifest.json'), path('manifest.json.sig')],
      { env: { ...process.env, SIGN_KEY: readFileSync(path('private'), 'utf8') } });
    const signature = readFileSync(path('manifest.json.sig'));
    const trust = { publicKey: readFileSync(path('public'), 'utf8'), keyId: 'fixture' };
    const installed = { dataVersion: 0, contentHash: null };
    assert.equal((await checkManifest(bytes, signature, trust, installed, 10000)).kind, 'available');
    const changed = Buffer.from(bytes);
    changed[changed.length - 2] ^= 1;
    assert.equal((await checkManifest(changed, signature, trust, installed, 10000)).kind, 'notSigned');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
