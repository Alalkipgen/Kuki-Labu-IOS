import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePhase, pendingStatus } from '../tools/audit-pwa.mjs';

test('phase audit requires an exact phase argument', () => {
  for (let i = 0; i <= 6; i++) assert.equal(parsePhase(['--phase', String(i)]), i);
  for (const args of [[], ['--phase', '7'], ['--phase', '-1'], ['--phase', '01'], ['--phase', '0', '--skip']]) assert.throws(() => parsePhase(args));
});
test('unimplemented verification fails once applicable', () => {
  assert.equal(pendingStatus(0, 1), 'not applicable yet');
  assert.equal(pendingStatus(1, 1), 'FAIL');
  assert.equal(pendingStatus(0, 1, true), 'FAIL');
});
