import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { budgets, measure, overBudget } from '../tools/check-budgets.mjs';

const file = (path, size) => ({ path, bytes: randomBytes(size) });

test('budgets count every static JS/CSS chunk and the service worker', () => {
  const assets = [file('assets/app.js', 100), file('assets/other.mjs', 100), file('assets/app.css', 100), file('sw.js', 100)];
  const sizes = measure([...assets, file('fonts/inter-400.woff2', 50),
    file('fonts/other.woff2', 500), file('index.html', 500)]);
  assert.equal(sizes.shellFiles, 4);
  assert.equal(sizes.shellGzip, assets.reduce((total, asset) => total + gzipSync(asset.bytes, { level: 9 }).length, 0));
  assert.equal(sizes.font, 50);
  assert.deepEqual(overBudget(sizes), []);
});
test('an oversized shell or font, or nothing to measure, fails', () => {
  assert.deepEqual(overBudget(measure([file('a.js', budgets.shellGzip + 1)])), ['app shell JS + CSS is over 100 KiB gzip']);
  assert.deepEqual(overBudget(measure([file('a.js', 1), file('fonts/Inter.woff2', budgets.font + 1)])),
    ['the default font is over 100 KB']);
  assert.deepEqual(overBudget(measure([])), ['no built JS or CSS to measure']);
});

// The cap applies to the sum of all measured chunks, not just initial-load resources.
test('the static bundle cap is 100 KiB and includes the boundary', () => {
  assert.equal(budgets.shellGzip, 102400);
  assert.equal(budgets.font, 102400);
  assert.deepEqual(overBudget({ shellFiles: 4, shellGzip: 102400, font: 102400 }), []);
  assert.deepEqual(overBudget({ shellFiles: 4, shellGzip: 102401, font: 102400 }),
    ['app shell JS + CSS is over 100 KiB gzip']);
});
