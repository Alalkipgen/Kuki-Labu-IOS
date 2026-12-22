import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { backupFeaturePresent, floorEnvironment, gateIntroductions, localWebkitSkip, missingPhaseOne, parsePhase, pendingStatus, phaseOneModules, phaseOneVectors } from '../tools/audit-pwa.mjs';

test('phase audit requires an exact phase argument', () => {
  for (let i = 0; i <= 6; i++) assert.equal(parsePhase(['--phase', String(i)]), i);
  assert.equal(parsePhase(['--phase', '1', '--skip-local-webkit']), 1);
  for (const args of [[], ['--phase', '7'], ['--phase', '-1'], ['--phase', '01'], ['--phase', '0', '--skip']]) assert.throws(() => parsePhase(args));
});
test('unimplemented verification fails once applicable', () => {
  assert.equal(pendingStatus(0, 1), 'not applicable yet');
  assert.equal(pendingStatus(1, 1), 'FAIL');
  assert.equal(pendingStatus(0, 1, true), 'FAIL');
});

test('phase audit preserves output from a failing child check', () => {
  const script = `import { cmd } from './tools/audit-pwa.mjs';
    process.exitCode = cmd(process.execPath, ['-e', "console.log('out-marker'); console.error('err-marker'); process.exit(3)"]) ? 1 : 0;`;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.match(run.stdout, /^out-marker$/m);
  assert.match(run.stderr, /^err-marker$/m);
});

test('phase audit forces WebKit instead of allowing a browser override', () => {
  const original = { FLOOR_BROWSER: 'chromium', FLOOR_CHROMIUM: '/tmp/browser', PATH: '/bin' };
  const env = floorEnvironment(original);
  assert.equal(env.FLOOR_BROWSER, 'webkit');
  assert.equal(env.FLOOR_CHROMIUM, undefined);
  assert.equal(env.PATH, '/bin');
  assert.equal(original.FLOOR_BROWSER, 'chromium');
});

test('phase gate alignment: future features do not pass before verification exists', () => {
  assert.deepEqual(gateIntroductions, { productionSearch: 3, network: 2, uiStrings: 3, uiBoundaries: 3 });
  for (const phase of Object.values(gateIntroductions)) {
    assert.equal(pendingStatus(phase - 1, phase), 'not applicable yet');
    assert.equal(pendingStatus(phase, phase), 'FAIL');
    assert.equal(pendingStatus(phase - 1, phase, true), 'FAIL');
  }
});
test('WebKit skip is local Amazon Linux only and cannot run in GitHub CI', () => {
  const args = ['--phase', '1', '--skip-local-webkit'];
  const amazon = 'NAME="Amazon Linux"\nID="amzn"\n';
  assert.equal(localWebkitSkip(args, {}, amazon), true);
  assert.equal(localWebkitSkip(['--phase', '1'], { CI: 'true' }, ''), false);
  assert.throws(() => localWebkitSkip(args, { CI: 'true' }, amazon));
  assert.throws(() => localWebkitSkip(args, { GITHUB_ACTIONS: 'true' }, amazon));
  assert.throws(() => localWebkitSkip(args, {}, 'ID=ubuntu\n'));
});

test('phase 1 coverage requires every planned module and merged vector pin', () => {
  const lock = { vendored: Object.fromEntries(phaseOneVectors.map((name) => [`upstream/vectors/${name}`, {}])) };
  assert.deepEqual(missingPhaseOne(() => true, lock), []);
  assert.deepEqual(missingPhaseOne((name) => name !== 'src/domain/backup.ts', lock), ['src/domain/backup.ts']);
  assert.deepEqual(missingPhaseOne(() => true, { vendored: {} }), phaseOneVectors.map((name) => `upstream/vectors/${name}`));
  assert.ok(phaseOneModules.includes('domain/hymnDataManifest.ts'));
  assert.ok(phaseOneModules.includes('models/settings.ts'));
  assert.ok(phaseOneModules.includes('models/backup.ts'));
});

// Backup gate: partial unconsumed infrastructure is not an exposed restore feature.
test('backup gate detects a feature or any consumer but not isolated helper types', () => {
  const files = [
    { path: 'src/models/backup.ts', content: 'export interface Backup {}' },
    { path: 'src/domain/backupEncode.ts', content: "import type { Backup } from '../models/backup'" },
  ];
  assert.equal(backupFeaturePresent(files), false);
  assert.equal(backupFeaturePresent([...files, { path: 'src/domain/backup.ts', content: '' }]), true);
  assert.equal(backupFeaturePresent([...files, { path: 'src/state/files.ts', content: "import { encode } from '../domain/backupEncode'" }]), true);
  assert.equal(backupFeaturePresent([...files, { path: 'src/ui/restore.svelte', content: "import('../domain/backupEncode.ts')" }]), true);
  assert.equal(backupFeaturePresent([...files, { path: 'src/data/backupFiles.ts', content: '' }]), true);
  assert.equal(backupFeaturePresent([{ path: 'src/ui/backup.svelte', content: '' }]), true);
  assert.equal(backupFeaturePresent([{ path: 'src/models/backup.ts', content: 'export const runtime = 1' }]), true);
  assert.equal(backupFeaturePresent([{ path: 'src/domain/backupEncode.ts', content: 'export function parse() {}' }]), true);
  assert.equal(backupFeaturePresent([{ path: 'src/domain/backupEncode.ts', content: 'export * from \"./backup\"' }]), true);
  assert.equal(backupFeaturePresent([{ path: 'src/models/backup.ts', content: 'export interface {' }]), true);
  assert.equal(pendingStatus(1, 1, false), 'FAIL');
  assert.equal(pendingStatus(0, 1, true), 'FAIL');
});
