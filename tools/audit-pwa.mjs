#!/usr/bin/env node
// Phase audit: incomplete verification fails closed; future features are not applicable yet.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function parsePhase(args) {
  if (args.length !== 2 || args[0] !== '--phase' || !/^[0-6]$/.test(args[1])) throw new Error('Usage: node tools/audit-pwa.mjs --phase <0..6>');
  return Number(args[1]);
}
export function pendingStatus(current, introduced, exists = false) {
  return current >= introduced || exists ? 'FAIL' : 'not applicable yet';
}
export function cmd(command, args) {
  console.log(`Running: ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
  if (result.error) console.error(`Command failed to start: ${result.error.message}`);
  if (result.signal) console.error(`Command terminated by signal: ${result.signal}`);
  return !result.error && result.status === 0;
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
  const paths = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const unsafe = paths.some((p) => /(^|\/)(?:private-data|\.upstream|\.env(?:\.|$)|\.dev\.vars)(?:\/|$)/i.test(p) || /\.(?:klp|key|pem|p8|jks)$/i.test(p));
  result('Tracked restricted paths', !unsafe, 'path check only; content and secret scans remain required');
  pending('Search spike: independent Android fixture top-3 comparison', 0);
  pending('Floor-device spike: recorded iOS 15.4, 17 and 18.4+ device evidence', 0);
  pending('Tracked corpus and secret content verification', 0);
  const src = existsSync(join(root, 'src'));
  const domain = existsSync(join(root, 'src/domain'));
  const ui = existsSync(join(root, 'src/ui'));
  const sw = existsSync(join(root, 'src/sw.ts'));
  const manifest = existsSync(join(root, 'src/data/hymnDataManifest.ts'));
  const pack = existsSync(join(root, 'src/data/sealedPack.ts'));
  const publicDir = existsSync(join(root, 'public'));
  const checks = [
    ['No unsafe HTML rendering', 1, src], ['Normalize has no NFD decomposition', 1, domain],
    ['Layer boundaries and pure domain', 1, src], ['Same-origin-only network isolation', 1, src],
    ['Generated strings and no hardcoded UI strings', 1, ui], ['Feature detection, not iOS user-agent parsing', 1, src],
    ['Unresolved code markers and security verification bypasses', 1, src],
    ['Vector runner coverage and every case', 1, domain], ['Android fixture search top-3', 1, domain],
    ['Android-compatible backup round trip', 1, domain], ['IndexedDB separation, atomicity and entry keys', 2, src],
    ['Tampered pack, manifest and signature negative tests', 2, manifest || pack],
    ['Robots and security headers', 2, publicDir], ['Service worker never caches pack', 2, sw],
    ['Build and size budgets with exact component sizes', 2, publicDir], ['Playwright WebKit offline reload', 2, sw],
    ['Reader repeat marks and VoiceOver', 3, ui], ['Lyric card repeat marks and pre-rendered sharing', 5, false],
  ];
  for (const [name, introduced, exists] of checks) pending(name, introduced, exists);
  console.log(`Phase ${phase}: ${failures ? `FAIL (${failures} checks)` : 'PASS'}`);
  return failures ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.exitCode = audit(parsePhase(process.argv.slice(2))); }
  catch (error) { console.error(`Phase audit failed: ${error.message.split('\n')[0]}`); process.exitCode = 1; }
}
