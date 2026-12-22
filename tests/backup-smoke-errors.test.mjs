import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Backup CI: failed setup remains a failure and emits a useful public annotation.
test('backup Android smoke annotates failures in GitHub Actions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'backup-error-'));
  try {
    mkdirSync(join(dir, 'tools'));
    mkdirSync(join(dir, 'src/domain'), { recursive: true });
    copyFileSync(new URL('../src/domain/kotlinInteger.ts', import.meta.url), join(dir, 'src/domain/kotlinInteger.ts'));
    copyFileSync(new URL('../src/domain/orderedJson.ts', import.meta.url), join(dir, 'src/domain/orderedJson.ts'));
    copyFileSync(new URL('../tools/backup-android-smoke.mjs', import.meta.url), join(dir, 'tools/backup-android-smoke.mjs'));
    const result = spawnSync(process.execPath, [join(dir, 'tools/backup-android-smoke.mjs')], {
      encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'true' },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /::error title=Android backup codec smoke::/);
    assert.doesNotMatch(result.stdout, /smoke:.*stable/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
