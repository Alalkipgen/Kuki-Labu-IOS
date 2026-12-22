import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { budgets, measure, overBudget } from '../tools/check-budgets.mjs';

const file = (path, size) => ({ path, bytes: randomBytes(size) });

test('budgets count built JS, CSS and the default font only', () => {
  const sizes = measure([file('assets/app.js', 100), file('assets/app.css', 100), file('fonts/inter-400.woff2', 50),
    file('fonts/other.woff2', 500), file('index.html', 500)]);
  assert.equal(sizes.shellFiles, 2);
  assert.equal(sizes.font, 50);
  assert.deepEqual(overBudget(sizes), []);
});
test('an oversized shell or font, or nothing to measure, fails', () => {
  assert.deepEqual(overBudget(measure([file('a.js', budgets.shellGzip + 1)])), ['app shell JS + CSS is over 60 KB gzip']);
  assert.deepEqual(overBudget(measure([file('a.js', 1), file('fonts/Inter.woff2', budgets.font + 1)])),
    ['the default font is over 100 KB']);
  assert.deepEqual(overBudget(measure([])), ['no built JS or CSS to measure']);
});
