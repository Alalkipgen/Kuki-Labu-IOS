import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect, scanTracked } from '../tools/scan-tracked.mjs';

const bytes = (value) => Buffer.from(value);
test('tracked-content audit catches restricted paths and synthetic credential patterns', () => {
  const privateHeader = ['-----BE', 'GIN TEST PRIVATE KEY-----'].join('');
  const dummyToken = ['gh', 'p_', 'x'.repeat(24)].join('');
  const assignment = ['access_', 'token = "', 'x'.repeat(24), '"'].join('');
  assert.deepEqual(inspect('private-data/example.txt', bytes('')), ['restricted path']);
  assert.deepEqual(inspect('build/hymns-pack.json', bytes('')), ['restricted path']);
  assert.deepEqual(inspect('example.txt', bytes(privateHeader)), ['private-key header']);
  assert.deepEqual(inspect('example.txt', bytes(dummyToken)), ['credential-like value']);
  assert.deepEqual(inspect('example.txt', bytes(assignment)), ['credential-like value']);
  assert.deepEqual(inspect('example.txt', bytes('synthetic data')), []);
});

test('tracked-content audit scans both Git index and working tree, without showing values', () => {
  const root = mkdtempSync(join(tmpdir(), 'tracked-audit-'));
  const git = (args) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
  try {
    git(['init', '-q']);
    const file = join(root, 'fixture.txt');
    const dummy = ['gh', 'p_', 'z'.repeat(24)].join('');
    writeFileSync(file, dummy); git(['add', 'fixture.txt']);
    writeFileSync(file, 'clean working tree');
    let result = scanTracked(root);
    assert.deepEqual(result.findings, [{ path: 'fixture.txt', category: 'credential-like value' }]);
    writeFileSync(file, 'clean index'); git(['add', 'fixture.txt']);
    writeFileSync(file, dummy);
    result = scanTracked(root);
    assert.deepEqual(result.findings, [{ path: 'fixture.txt', category: 'credential-like value' }]);
    writeFileSync(file, 'clean'); git(['add', 'fixture.txt']);
    mkdirSync(join(root, 'private-data')); writeFileSync(join(root, 'private-data', 'data.txt'), 'synthetic');
    git(['add', 'private-data/data.txt']);
    assert.deepEqual(scanTracked(root).findings, [{ path: 'private-data/data.txt', category: 'restricted path' }]);
    symlinkSync('fixture.txt', join(root, 'alias')); git(['add', 'alias']);
    assert.ok(scanTracked(root).findings.some((finding) => finding.category === 'tracked symlink not scanned'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
