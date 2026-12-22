import { test } from 'node:test';
import assert from 'node:assert/strict';
import { of } from '../src/domain/bookShortName.ts';
import { choose } from '../src/domain/barLabels.ts';

test('book bar: Kotlin whitespace and UTF-16 fallback', () => {
  assert.equal(of('other', '\u001cquux\u00a0'), 'QUU');
  assert.equal(of('other', '\ufeffab'), '\ufeffAB');
  assert.equal(of('abcdef', '  '), 'ABC');
});
test('book bar: measure candidates in order and stop on fit', () => {
  const calls = [];
  const full = ['Quxx', 'Zorr']; const short = ['Q', 'Z'];
  const chosen = choose(full, short, 0, (names) => { calls.push([...names]); return names.join('').length <= 5; });
  assert.deepEqual(calls, [full, ['Quxx', 'Z']]);
  assert.deepEqual(chosen, ['Quxx', 'Z']);
  assert.throws(() => choose(full, ['Q'], 0, () => true));
});
