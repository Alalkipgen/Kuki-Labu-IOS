import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectedSearchTopThree } from '../tools/audit-search-expectation.mjs';

test('search gate retains every golden exact hit before compact results', () => {
  assert.deepEqual(expectedSearchTopThree(['a/1'], ['a/1', 'b/2', 'c/3', 'd/4']), ['a/1', 'b/2', 'c/3']);
  assert.deepEqual(expectedSearchTopThree(['a/1', 'b/2', 'c/3'], ['d/4']), ['a/1', 'b/2', 'c/3']);
  assert.deepEqual(expectedSearchTopThree([], ['a/1', 'a/1', 'b/2']), ['a/1', 'b/2']);
  assert.deepEqual(expectedSearchTopThree([], []), []);
});
