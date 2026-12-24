#!/usr/bin/env node
// Build size budgets (docs/ARCHITECTURE.md §11): all static JS/CSS chunks, including the service worker, ≤ 145 KiB (148,480 B) gzip (W-131), default font
// (Inter) ≤ 100 KB. KB = 1024 bytes. Device timings are measured on phones, not here.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const budgets = Object.freeze({ shellGzip: 145 * 1024, font: 100 * 1024 });

export function measure(files) {
  const shell = files.filter((file) => /\.(?:js|mjs|css)$/i.test(file.path));
  const font = files.filter((file) => /(?:^|\/)inter[^/]*\.woff2$/i.test(file.path));
  return {
    shellFiles: shell.length,
    shellGzip: shell.reduce((total, file) => total + gzipSync(file.bytes, { level: 9 }).length, 0),
    fontFiles: font.length,
    font: font.reduce((total, file) => total + file.bytes.length, 0),
  };
}
export function overBudget(sizes) {
  const problems = [];
  if (!sizes.shellFiles) problems.push('no built JS or CSS to measure');
  if (sizes.shellGzip > budgets.shellGzip) problems.push('app shell JS + CSS is over 145 KiB gzip');
  if (sizes.font > budgets.font) problems.push('the default font is over 100 KB');
  return problems;
}
function filesUnder(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? filesUnder(join(dir, entry.name), `${prefix}${entry.name}/`)
    : [{ path: `${prefix}${entry.name}`, bytes: readFileSync(join(dir, entry.name)) }]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = process.argv[2] ?? 'dist';
  if (!existsSync(join(dir, 'index.html'))) { console.error(`FAIL: ${dir} holds no built app`); process.exitCode = 1; }
  else {
    const sizes = measure(filesUnder(dir));
    console.log(`app shell JS + CSS: ${sizes.shellGzip} bytes gzip in ${sizes.shellFiles} files (budget ${budgets.shellGzip})`);
    console.log(sizes.fontFiles ? `default font: ${sizes.font} bytes (budget ${budgets.font})` : 'default font: not in this build');
    const problems = overBudget(sizes);
    for (const problem of problems) console.error(`FAIL: ${problem}`);
    process.exitCode = problems.length ? 1 : 0;
  }
}
