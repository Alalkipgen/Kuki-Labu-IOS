#!/usr/bin/env node
// Phase audit: incomplete verification fails closed; future features are not applicable yet.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanSource } from './audit-source.mjs';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function parsePhase(args) {
  if (![2, 3].includes(args.length) || args[0] !== '--phase' || !/^[0-6]$/.test(args[1]) || (args.length === 3 && args[2] !== '--skip-local-webkit')) throw new Error('Usage: node tools/audit-pwa.mjs --phase <0..6> [--skip-local-webkit]');
  return Number(args[1]);
}
export function localWebkitSkip(args, env, osRelease) {
  if (args.length !== 3) return false;
  if (env.CI || env.GITHUB_ACTIONS || !/^ID=["']?amzn["']?$/m.test(osRelease)) {
    throw new Error('WebKit skip is allowed only on local Amazon Linux, never in CI');
  }
  return true;
}
export const gateIntroductions = Object.freeze({ productionSearch: 3, network: 2, uiStrings: 3, uiBoundaries: 3 });
// Phase 1 coverage: presence is not a substitute for vector or behavior tests.
export const phaseOneModules = Object.freeze([
  'models/hymn.ts', 'models/user.ts', 'models/settings.ts', 'models/backup.ts',
  'domain/normalize.ts', 'domain/repeatMarks.ts',
  'domain/numberJump.ts', 'domain/bookOrder.ts', 'domain/bookShortName.ts', 'domain/barLabels.ts',
  'domain/searchRank.ts', 'domain/searchIndex.ts', 'domain/noSpaceSearch.ts', 'domain/snippet.ts',
  'domain/didYouMean.ts', 'domain/searchGroups.ts', 'domain/searchService.ts',
  'domain/chordPro.ts', 'domain/chordSheet.ts', 'domain/chordPalette.ts', 'domain/backup.ts',
  'domain/settingsRestore.ts', 'domain/setlistShare.ts', 'domain/setlistOrder.ts', 'domain/setlistRun.ts',
  'domain/shareText.ts', 'domain/autoScrollMath.ts', 'domain/pageSwipe.ts', 'domain/readingFormat.ts',
  'domain/solfaLine.ts', 'domain/titleCase.ts', 'domain/dailyHymn.ts', 'domain/historyDays.ts',
  'domain/recentSearches.ts', 'domain/entryRows.ts', 'domain/uiVariants.ts', 'domain/hymnDataManifest.ts',
]);
export const phaseOneVectors = Object.freeze(['backup.json', 'setlist-share.json', 'chordpro.json']);
export function missingPhaseOne(hasFile, lock) {
  return [
    ...phaseOneModules.filter((file) => !hasFile(`src/${file}`)).map((file) => `src/${file}`),
    ...phaseOneVectors.filter((file) => !lock?.vendored?.[`upstream/vectors/${file}`]).map((file) => `upstream/vectors/${file}`),
  ];
}
export function pendingStatus(current, introduced, exists = false) {
  return current >= introduced || exists ? 'FAIL' : 'not applicable yet';
}
// Backup gate: isolated type declarations and an unconsumed encoder are not a restore feature.
// Extra exports, any consumer, or any other backup-named source activates the early gate.
export function backupFeaturePresent(files) {
  const model = 'src/models/backup.ts', encoder = 'src/domain/backupEncode.ts';
  const encoderExports = new Set(['APP', 'FORMAT', 'MAX_TEXT_CHARS', 'MAX_ROWS', 'MAX_CHORD_CHARS', 'formatFor', 'encode']);
  return files.some(({ path, content }) => {
    if (path === model || path === encoder) {
      const tree = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
      if (tree.parseDiagnostics.length) return true;
      if (path === model) return tree.statements.some((node) =>
        !ts.isInterfaceDeclaration(node) && !ts.isTypeAliasDeclaration(node) &&
        !(ts.isImportDeclaration(node) && node.importClause?.isTypeOnly));
      return tree.statements.some((node) => {
        if (ts.isExportDeclaration(node) || ts.isExportAssignment(node)) return true;
        if (!node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) return false;
        if (ts.isFunctionDeclaration(node)) return !node.name || !encoderExports.has(node.name.text);
        if (ts.isVariableStatement(node)) return node.declarationList.declarations.some((decl) =>
          !ts.isIdentifier(decl.name) || !encoderExports.has(decl.name.text));
        return true;
      });
    }
    return /(?:^|\/)backup[^/]*\.(?:[cm]?[jt]sx?|svelte)$/i.test(path) ||
      /(?:backupEncode|models\/backup)(?:\.[cm]?[jt]sx?)?["'`]/.test(content);
  });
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
function audit(phase, skipWebkit = false) {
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
  if (phase >= 1) {
    const missing = missingPhaseOne((path) => existsSync(join(root, path)), lock);
    result('Phase 1 domain modules and merged vector pins present', missing.length === 0,
      missing.length ? `missing ${missing.join(', ')}` : 'presence only; separate tests verify behavior');
  } else console.log('not applicable yet: Phase 1 domain modules and merged vector pins present');
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  result('All vendored vectors tested', !!pkg.scripts?.test && existsSync(join(root, 'tests/vectors.test.mjs')) && cmd('node', ['--test', 'tests/vectors.test.mjs']) && cmd('npm', ['test']), 'runner and npm test must both pass');
  result('Tracked-file path and credential-pattern scan', cmd('node', ['tools/scan-tracked.mjs']), 'pattern-based; not proof of absence');
  result('Search spike fixture and SQLite top-3', !!pkg.scripts?.['spike:search'] && cmd('npm', ['run', 'spike:search']));
  if (skipWebkit) console.log('SKIPPED: Floor spike: desktop WebKit — local only; CI WebKit remains mandatory');
  else {
    const floorBuild = cmd('npm', ['--prefix', 'spikes/floor', 'run', 'build'], floorEnvironment(process.env));
    const floorTest = cmd('npm', ['--prefix', 'spikes/floor', 'test'], floorEnvironment(process.env));
    result('Floor spike: desktop WebKit build and tests', floorBuild && floorTest, 'physical iPhone testing remains pre-launch');
  }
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
  const backup = backupFeaturePresent(source.map((path) => ({
    path: path.slice(root.length + 1).replaceAll('\\', '/'), content: readFileSync(path, 'utf8'),
  })));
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
  pending('Production fixture search: Android top-3', gateIntroductions.productionSearch, containsPath(/\/ui\/.*search[^/]*\.(?:svelte|[cm]?[jt]sx?)$/i));
  const uiGuard = cmd('node', ['tools/audit-ui-ast.mjs']);
  result('UI/Svelte boundary guard regression tests', uiGuard && cmd('node', ['--test', 'tests/audit-ui-ast.test.mjs']));
  if (ui) result('Full UI/Svelte semantic layer boundaries', uiGuard);
  else pending('Full UI/Svelte semantic layer boundaries', gateIntroductions.uiBoundaries);
  const checks = [
    ['Same-origin-only network isolation', gateIntroductions.network, sw || existsSync(join(root, 'src/data/hymnUpdates.ts'))],
    ['No hardcoded UI strings', gateIntroductions.uiStrings, ui],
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
  console.log(`Phase ${phase}: ${failures ? `FAIL (${failures} checks)` : 'PASS'}${skipWebkit ? ' (local WebKit skipped; CI required)' : ''}`);
  return failures ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    const phase = parsePhase(args);
    const osRelease = args.length === 3 ? readFileSync('/etc/os-release', 'utf8') : '';
    process.exitCode = audit(phase, localWebkitSkip(args, process.env, osRelease));
  }
  catch (error) { console.error(`Phase audit failed: ${error.message.split('\n')[0]}`); process.exitCode = 1; }
}
