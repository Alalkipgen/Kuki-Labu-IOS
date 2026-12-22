import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { floorEnvironment, parsePhase, pendingStatus } from '../tools/audit-pwa.mjs';

test('phase audit requires an exact phase argument', () => {
  for (let i = 0; i <= 6; i++) assert.equal(parsePhase(['--phase', String(i)]), i);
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
