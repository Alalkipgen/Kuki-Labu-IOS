#!/usr/bin/env node
// Phase audit: incomplete verification fails closed; future features are not applicable yet.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanSource } from './audit-source.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function parsePhase(args) {
  if (args.length !== 2 || args[0] !== '--phase' || !/^[0-6]$/.test(args[1])) throw new Error('Usage: node tools/audit-pwa.mjs --phase <0..6>');
  return Number(args[1]);
}
export function pendingStatus(current, introduced, exists = false) {
  return current >= introduced || exists ? 'FAIL' : 'not applicable yet';
}
export function floorEnvironment(env) {
  const result = { ...env, FLOOR_BROWSER: 'webkit' };
  delete result.FLOOR_CHROMIUM;
  return result;
}
export function cmd(command, args, env = process.env) {
  console.log(`Running check: ${command}`);
  const result = spawnSync(command, args, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'], env });
  if (result.error) console.error(`Command failed to start: ${result.error.message}`);
  if (result.signal) console.error(`Command terminated by signal: ${result.signal}`);
  return !result.error && result.status === 0;
}
function sourceFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Source symlink cannot be audited');
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:[cm]?[jt]sx?|svelte)$/i.test(entry.name) ? [path] : [];
  });
}
function audit(phase) {
  let failures = 0;
  function result(name, ok, info = '') {
    console.log(`${ok ? 'PASS' : 'FAIL'}: ${name}${info ? ` — ${info}` : ''}`);
    if (!ok) failures++;
  }
  function pending(name, introduced, exists = false) {
    const status = pendingStatus(phase, introduced, exists);
    console.log(`${status}: ${name}${status === 'FAIL' ? ' — verification not implemented' : ''}`);
    if (status === 'FAIL') failures++;
  }
  result('Node 24', Number(process.versions.node.split('.')[0]) === 24);
  result('Project checks', cmd('npm', ['run', 'check']));
  result('Upstream hashes', cmd('npm', ['run', 'upstream:check']));
  let lock;
  try { lock = JSON.parse(readFileSync(join(root, 'upstream.lock.json'), 'utf8')); } catch { lock = null; }
  const vectors = ['normalize.json', 'repeat-marks.json'];
  result('Phase 0 upstream vectors pinned', !!lock && vectors.every((name) => lock.vendored?.[`upstream/vectors/${name}`]));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  result('All vendored vectors tested', !!pkg.scripts?.test && existsSync(join(root, 'tests/vectors.test.mjs')) && cmd('node', ['--test', 'tests/vectors.test.mjs']) && cmd('npm', ['test']), 'runner and npm test must both pass');
  result('Tracked-file path and credential-pattern scan', cmd('node', ['tools/scan-tracked.mjs']), 'pattern-based; not proof of absence');
  result('Search spike fixture and SQLite top-3', !!pkg.scripts?.['spike:search'] && cmd('npm', ['run', 'spike:search']));
  const floorBuild = cmd('npm', ['--prefix', 'spikes/floor', 'run', 'build'], floorEnvironment(process.env));
  const floorTest = cmd('npm', ['--prefix', 'spikes/floor', 'test'], floorEnvironment(process.env));
  result('Floor spike: desktop WebKit build and tests', floorBuild && floorTest, 'physical iPhone testing remains pre-launch');
  const sourceIssues = scanSource(root);
  for (const issue of sourceIssues) console.error(`FAIL: ${issue.path} — ${issue.rule}`);
  result('Present source: conservative lexical safety guards', sourceIssues.length === 0, 'not full semantic verification');
  result('Domain AST boundary and purity guard', cmd('node', ['tools/audit-domain-ast.mjs']), 'UI/Svelte verification remains separate');
  result('Generated strings match pinned sources', cmd('npm', ['run', 'strings:check']));
  const source = sourceFiles(join(root, 'src'));
  const containsPath = (pattern) => source.some((path) => pattern.test(path));
  const ui = source.some((path) => path.startsWith(join(root, 'src/ui') + '/'));
  const sw = containsPath(/\/sw\.[cm]?[jt]s$/i);
  const search = containsPath(/\/(?:domain|state)\/.*search[^/]*\.[cm]?[jt]sx?$/i);
  const backup = containsPath(/\/backup[^/]*\.[cm]?[jt]sx?$/i);
  const idb = source.some((path) => /\bindexedDB\b/.test(readFileSync(path, 'utf8')));
  const manifest = containsPath(/\/data\/.*manifest[^/]*\.[cm]?[jt]sx?$/i);
  const pack = containsPath(/\/data\/.*(?:pack|sealed)[^/]*\.[cm]?[jt]sx?$/i);
  const headers = existsSync(join(root, 'public/robots.txt')) || existsSync(join(root, 'public/_headers'));
  const reader = containsPath(/\/reader[^/]*\.(?:svelte|[cm]?[jt]sx?)$/i);
  const lyricCard = containsPath(/\/lyric[-_]?card[^/]*\.(?:svelte|[cm]?[jt]sx?)$/i);
  const appShell = existsSync(join(root, 'index.html'));
  if (pkg.scripts?.build) result('Toolchain build', cmd('npm', ['run', 'build']), appShell ? 'app build' : 'domain-only build until the app shell exists');
  else pending('Toolchain build', 1);
  if (search) result('Search domain fixture: Android top-3', !!pkg.scripts?.['search:fixture'] && cmd('npm', ['run', 'search:fixture']), 'phrase index; remaining search features tracked separately');
  else pending('Search domain fixture: Android top-3', 1);
  pending('Production fixture search: Android top-3', 1, appShell);
  const uiGuard = cmd('node', ['tools/audit-ui-ast.mjs']);
  result('UI/Svelte boundary guard regression tests', uiGuard && cmd('node', ['--test', 'tests/audit-ui-ast.test.mjs']));
  if (ui) result('Full UI/Svelte semantic layer boundaries', uiGuard);
  else console.log('not applicable yet: Full UI/Svelte semantic layer boundaries — no UI source');
  const checks = [
    ['Same-origin-only network isolation', 1, sw || existsSync(join(root, 'src/data/hymnUpdates.ts'))],
    ['No hardcoded UI strings', 1, ui],
    ['Android-compatible backup round trip', 1, backup],
    ['IndexedDB separation, atomicity and entry keys', 2, idb],
    ['Pack verification bypasses and negative tests', 2, manifest || pack],
    ['Robots and security headers', 2, headers],
    ['Service worker never caches pack', 2, sw],
    ['Build and size budgets with exact component sizes', 2, sw || appShell],
    ['Playwright WebKit offline reload', 2, sw],
    ['Reader repeat marks and VoiceOver', 3, reader],
    ['Lyric card repeat marks and pre-rendered sharing', 5, lyricCard],
  ];
  for (const [name, introduced, exists] of checks) pending(name, introduced, exists);
  console.log(`Phase ${phase}: ${failures ? `FAIL (${failures} checks)` : 'PASS'}`);
  return failures ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.exitCode = audit(parsePhase(process.argv.slice(2))); }
  catch (error) { console.error(`Phase audit failed: ${error.message.split('\n')[0]}`); process.exitCode = 1; }
}
