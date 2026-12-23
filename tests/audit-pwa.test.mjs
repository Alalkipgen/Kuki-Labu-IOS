import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { compatSuites, requiredCompat } from '../tools/compat-check.mjs';
import { floorEnvironment, gateIntroductions, localWebkitSkip, matchesSourcePath, missingPhaseOne, parsePhase, pendingStatus, phaseOneModules, phaseOneVectors, disabledTest, phaseTwoDataGates, requiredDataSuites, offlineProblem, offlineSpec, hymnTransportProblem, hymnTransportSpec, phaseTwoShellGates, uiGateConfig, uiGateSpecs, uiGateStatus } from '../tools/audit-pwa.mjs';
import { existsSync } from 'node:fs';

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
  assert.deepEqual(gateIntroductions, { productionSearch: 3, network: 2, uiStrings: 3, uiBoundaries: 3, lyricCard: 5 });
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

// Phase 1 vector gate: missing chord or manifest vectors must fail even when all modules exist.
test('phase one requires each chord and manifest vector pin', () => {
  const vendored = Object.fromEntries(phaseOneVectors.map((name) => [`upstream/vectors/${name}`, {}]));
  for (const name of ['chord-sheet.json', 'chord-palette.json', 'manifest-policy.json']) {
    const missing = { ...vendored }; delete missing[`upstream/vectors/${name}`];
    assert.deepEqual(missingPhaseOne(() => true, { vendored: missing }), [`upstream/vectors/${name}`]);
  }
});

// Source path matching: a parent directory named data must not activate pack checks.
test('phase audit identifies features relative to the repository', () => {
  const manifest = /\/data\/.*manifest[^/]*\.[cm]?[jt]sx?$/i;
  const pack = /\/data\/.*(?:pack|sealed)[^/]*\.[cm]?[jt]sx?$/i;
  for (const root of ['/data/ios/project', '/tmp/data/project', '/home/runner/work/project']) {
    assert.equal(matchesSourcePath(root, `${root}/src/domain/hymnDataManifest.ts`, manifest), false);
    assert.equal(matchesSourcePath(root, `${root}/src/data/releaseManifest.ts`, manifest), true);
    assert.equal(matchesSourcePath(root, `${root}/src/domain/backup.ts`, pack), false);
    assert.equal(matchesSourcePath(root, `${root}/src/data/sealedPack.ts`, pack), true);
  }
});

// Phase 2 data gates: absent features stay pending, present features need their exact suites.
test('phase 2 data suites are required by source, detection or phase', () => {
  const { storage, pack } = phaseTwoDataGates;
  const has = (...files) => (file) => files.includes(file);
  assert.equal(requiredDataSuites(storage, 0, false, has()), null);
  assert.deepEqual(requiredDataSuites(storage, 0, false, has('src/data/db.ts')),
    { tests: ['tests/vitest/data-db.test.ts'], missing: ['tests/vitest/data-db.test.ts'] });
  assert.deepEqual(requiredDataSuites(storage, 0, true, has()).missing, ['src/data/db.ts', 'tests/vitest/data-db.test.ts']);
  assert.equal(requiredDataSuites(storage, 2, false, has()).missing.length, 4);
  assert.equal(requiredDataSuites(pack, 2, false, has()).missing.length, 4);
  assert.deepEqual(requiredDataSuites(pack, 1, true, has('src/data/manifest.ts', 'tests/vitest/data-manifest.test.ts')),
    { tests: ['tests/vitest/data-manifest.test.ts'], missing: [] });
});
test('phase 2 data suites reject disabled or focused cases', () => {
  for (const text of ["it.skip('a')", "test.only('a')", "it.todo('a')", "it.skipIf(x)('a')", "test('a', { skip: true }, f)"]) {
    assert.equal(disabledTest(text), true, text);
  }
  assert.equal(disabledTest("it('refuses a skipped byte', () => {})"), false);
});
test('PackSeal compatibility suites follow pack and manifest sources', () => {
  const [pack, manifest] = compatSuites.map((suite) => suite.test);
  const has = (...files) => (file) => files.includes(file);
  assert.deepEqual(requiredCompat(has(), []), []);
  assert.deepEqual(requiredCompat(has('tools/seal.mjs'), []), [pack]);
  assert.deepEqual(requiredCompat(has('src/data/manifest.ts'), ['src/data/manifest.ts']), [manifest]);
  assert.deepEqual(requiredCompat(has(), ['src/data/sealedReader.ts']), [pack, manifest]);
});

test('shell suites are required by their source or phase 2', () => {
  const none = () => false;
  assert.equal(requiredDataSuites(phaseTwoShellGates.serviceWorker, 1, false, none), null);
  assert.deepEqual(requiredDataSuites(phaseTwoShellGates.environment, 2, false, none).missing,
    ['src/platform/env.ts', 'tests/vitest/platform-env.test.ts']);
  assert.deepEqual(requiredDataSuites(phaseTwoShellGates.serviceWorker, 1, true, (p) => p === 'src/sw.ts').missing,
    ['tests/vitest/sw.test.ts']);
});
test('the offline reload check needs a real, enabled offline spec and script', () => {
  const spec = "test('offline', async ({ context }) => { await context.setOffline(true); });";
  const scripts = { e2e: 'playwright test' };
  assert.equal(offlineProblem(() => spec, scripts), null);
  assert.match(offlineProblem(() => null, scripts), /missing/);
  assert.match(offlineProblem(() => spec, {}), /e2e script/);
  assert.match(offlineProblem(() => `test.skip(true); ${spec}`, scripts), /disabled/);
  assert.match(offlineProblem(() => "test('x', () => {});", scripts), /never goes offline/);
  assert.equal(offlineSpec, 'e2e/offline-reload.spec.ts');
});

test('production screen gates run once the screen exists and fail at their phase without it', () => {
  assert.equal(uiGateStatus(1, 3, false), 'not applicable yet');
  assert.equal(uiGateStatus(3, 3, false), 'missing screen');
  assert.equal(uiGateStatus(1, 3, true), 'run');
  for (const file of [uiGateConfig, ...Object.values(uiGateSpecs)]) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
});


test('hymn transport gate requires an enabled contract suite', () => {
  assert.equal(hymnTransportSpec, 'tests/audit-hymn-network.test.mjs');
  assert.match(hymnTransportProblem(() => null), /missing/);
  assert.match(hymnTransportProblem(() => "test.skip('x')"), /disabled/);
  assert.equal(hymnTransportProblem(() => "test('x', () => {})"), null);
});
