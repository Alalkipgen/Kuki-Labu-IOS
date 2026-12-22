// Sealed pack writer: argument rules and key handling; Android comparison is in tests/compat/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { headerJson, seal } from '../tools/seal.mjs';

const header = { keyId: 'fixture', dataVersion: 3, contentHash: 'ab'.repeat(32), packMode: 'release' };

test('seal header matches the PackSeal field order and rules', () => {
  assert.equal(headerJson(header), `{"format":2,"keyId":"fixture","dataVersion":3,"contentHash":"${'ab'.repeat(32)}","packMode":"release"}`);
  for (const bad of [{ keyId: 'Bad' }, { keyId: 'a\n' }, { dataVersion: 0 }, { dataVersion: 2 ** 31 },
    { contentHash: 'AB'.repeat(32) }, { contentHash: 'ab' }, { packMode: 'staging' }]) {
    assert.throws(() => headerJson({ ...header, ...bad }), JSON.stringify(bad));
  }
  assert.throws(() => seal(Buffer.from('{}'), randomBytes(16), header));
});

test('seal command refuses a missing or short key without printing it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'seal-'));
  try {
    writeFileSync(join(dir, 'in.json'), '{}');
    const short = randomBytes(16).toString('base64');
    for (const env of [{}, { SEAL_KEY: short }]) {
      const run = spawnSync(process.execPath, ['tools/seal.mjs', '--key-env', 'SEAL_KEY', '--key-id', 'fixture',
        '--data-version', '1', '--content-hash', 'ab'.repeat(32), '--pack-mode', 'dev',
        join(dir, 'in.json'), join(dir, 'out.klp')], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });
      assert.equal(run.status, 1);
      assert.match(run.stderr, /SEAL_KEY/);
      assert.ok(!run.stderr.includes(short));
      assert.equal(existsSync(join(dir, 'out.klp')), false);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
