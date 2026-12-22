import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkVendor, validateLock } from '../tools/upstream-sync.mjs';

const digest = (text) => createHash('sha256').update(text).digest('hex');
const sample = () => ({
  schema: 1, repo: 'Alalkipgen/Kuki-Labu', commit: 'a'.repeat(40), androidVersion: '1.0.3', syncedAt: '2026-12-22',
  vendored: { 'upstream/strings.xml': { from: 'app/src/main/res/values/strings.xml', sha256: digest('synthetic') } },
  fetched: Object.fromEntries(['fixtures/data', 'fixtures/test-data/golden-search.tsv', 'app/src/main/res/font', 'tool', 'app/src/main/java/com/kukilabu/domain/Backup.kt', 'app/src/main/java/com/kukilabu/domain/SetlistShare.kt', 'app/src/main/java/com/kukilabu/domain/UiVariantModels.kt', 'app/src/main/java/com/kukilabu/domain/model/Models.kt'].map((p) => [p, { gitSha: 'b'.repeat(40) }])),
});
const workspace = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'upstream-test-'));
  try { mkdirSync(join(dir, 'upstream')); writeFileSync(join(dir, 'upstream/strings.xml'), 'synthetic'); fn(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
};
test('valid lock and matching file pass offline', () => workspace((dir) => checkVendor(dir, sample())));
test('changed vendored bytes fail', () => workspace((dir) => { writeFileSync(join(dir, 'upstream/strings.xml'), 'changed'); assert.throws(() => checkVendor(dir, sample()), /hash mismatch/); }));
test('unlisted vendored file fails', () => workspace((dir) => { writeFileSync(join(dir, 'upstream/extra'), 'x'); assert.throws(() => checkVendor(dir, sample()), /file list/); }));
test('missing vendored file fails', () => workspace((dir) => { rmSync(join(dir, 'upstream/strings.xml')); assert.throws(() => checkVendor(dir, sample()), /file list/); }));
test('path traversal and unexpected source are refused', () => { const lock = sample(); lock.vendored['upstream/../secret'] = { from: 'tool/key', sha256: 'a'.repeat(64) }; assert.throws(() => validateLock(lock), /Invalid vendored/); });
test('abbreviated commit is refused', () => { const lock = sample(); lock.commit = 'd108c13'; assert.throws(() => validateLock(lock), /full commit/); });
test('extra fetched source is refused', () => { const lock = sample(); lock.fetched['private-data'] = { gitSha: 'a'.repeat(40) }; assert.throws(() => validateLock(lock), /Unexpected fetched/); });
test('missing mandatory strings source is refused', () => { const lock = sample(); delete lock.vendored['upstream/strings.xml']; assert.throws(() => validateLock(lock), /Missing/); });

test('previous lock shape is allowed only during explicit sync migration', () => {
  const lock = sample();
  for (const name of Object.keys(lock.fetched)) if (name.startsWith('app/src/main/java/')) delete lock.fetched[name];
  assert.throws(() => validateLock(lock), /Unexpected fetched/);
  validateLock(lock, true);
  lock.fetched['private-data'] = { gitSha: 'a'.repeat(40) };
  assert.throws(() => validateLock(lock, true), /Unexpected fetched/);
});
