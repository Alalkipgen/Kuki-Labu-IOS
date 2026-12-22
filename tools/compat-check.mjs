#!/usr/bin/env node
// Pack compatibility gate: Android's PackSeal.java at the pin must agree with this repo, both ways.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { disabledTest } from './audit-pwa.mjs';

export const compatSuites = Object.freeze([
  { sources: ['tools/seal.mjs', 'src/data/packOpen.ts'], test: 'tests/compat/pack-compat.test.mjs' },
  { sources: ['src/data/manifest.ts'], test: 'tests/compat/manifest-compat.test.mjs' },
]);
const relatedName = /(?:pack|sealed|manifest)[^/]*\.[cm]?[jt]s$/i;
export function requiredCompat(hasFile, dataFiles) {
  const listed = compatSuites.filter((suite) => suite.sources.some(hasFile));
  // An unlisted pack or manifest module must not escape the Android comparison.
  const known = new Set(compatSuites.flatMap((suite) => suite.sources));
  const unlisted = dataFiles.some((file) => relatedName.test(file) && !known.has(file));
  return (unlisted ? [...compatSuites] : listed).map((suite) => suite.test);
}
function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const hasFile = (path) => existsSync(join(root, path));
  const data = join(root, 'src/data');
  const dataFiles = existsSync(data)
    ? readdirSync(data, { recursive: true }).map((name) => `src/data/${String(name)}`) : [];
  const tests = requiredCompat(hasFile, dataFiles);
  if (!tests.length) { console.log('not applicable yet: PackSeal.java compatibility'); return 0; }
  const missing = [...tests, '.upstream/android/tool/PackSeal.java'].filter((file) => !hasFile(file));
  if (missing.length) { console.error(`FAIL: PackSeal.java compatibility — missing ${missing.join(', ')}`); return 1; }
  if (tests.some((file) => disabledTest(readFileSync(join(root, file), 'utf8')))) {
    console.error('FAIL: PackSeal.java compatibility — disabled or focused cases'); return 1;
  }
  const run = spawnSync(process.execPath, ['--test', ...tests], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
  console.log(`${run.status === 0 ? 'PASS' : 'FAIL'}: PackSeal.java compatibility — ${tests.join(', ')}`);
  return run.status === 0 ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main();
