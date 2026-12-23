#!/usr/bin/env node
// Phase audit: incomplete verification fails closed; future features are not applicable yet.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanSource } from './audit-source.mjs';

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
export const gateIntroductions = Object.freeze({ productionSearch: 3, network: 2, uiStrings: 3, uiBoundaries: 3, lyricCard: 5 });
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
// Phase 1 coverage: every documented domain vector must be pinned, not merely those already vendored.
export const phaseOneVectors = Object.freeze([
  'normalize.json', 'repeat-marks.json', 'number-jump.json', 'book-short-name.json', 'book-order.json', 'bar-labels.json',
  'search-rank.json', 'no-space-search.json', 'snippet.json', 'did-you-mean.json', 'search-groups.json',
  'chordpro.json', 'chord-sheet.json', 'chord-palette.json', 'backup.json', 'setlist-share.json',
  'setlist-order.json', 'setlist-run.json', 'share-text.json', 'auto-scroll-math.json', 'page-swipe.json',
  'reading-format.json', 'solfa-line.json', 'title-case.json', 'daily-hymn.json', 'history-days.json',
  'recent-searches.json', 'entry-rows.json', 'ui-variants.json', 'manifest-policy.json',
]);
export function missingPhaseOne(hasFile, lock) {
  return [
    ...phaseOneModules.filter((file) => !hasFile(`src/${file}`)).map((file) => `src/${file}`),
    ...phaseOneVectors.filter((file) => !lock?.vendored?.[`upstream/vectors/${file}`]).map((file) => `upstream/vectors/${file}`),
  ];
}
// Phase 2 data gates: the listed source, its use, or phase 2 requires these suites; never skipped.
export const phaseTwoDataGates = Object.freeze({
  storage: Object.freeze([
    { source: 'src/data/db.ts', test: 'tests/vitest/data-db.test.ts' },
    { source: 'src/data/importer.ts', test: 'tests/vitest/data-importer.test.ts' },
  ]),
  pack: Object.freeze([
    { source: 'src/data/packOpen.ts', test: 'tests/vitest/data-pack-open.test.ts' },
    { source: 'src/data/manifest.ts', test: 'tests/vitest/data-manifest.test.ts' },
  ]),
});
export function requiredDataSuites(entries, phase, detected, hasFile) {
  if (phase < 2 && !detected && !entries.some((entry) => hasFile(entry.source))) return null;
  let required = entries.filter((entry) => phase >= 2 || hasFile(entry.source));
  // A feature detected under another file name must still use the planned module and its suite.
  if (!required.length) required = entries.slice(0, 1);
  const missing = required.flatMap((entry) => [entry.source, entry.test]).filter((file) => !hasFile(file));
  return { tests: required.map((entry) => entry.test), missing };
}
// Phase 2 shell gates: like the data gates, the source or phase 2 requires the suite.
export const phaseTwoShellGates = Object.freeze({
  environment: Object.freeze([{ source: 'src/platform/env.ts', test: 'tests/vitest/platform-env.test.ts' }]),
  serviceWorker: Object.freeze([{ source: 'src/sw.ts', test: 'tests/vitest/sw.test.ts' }]),
});
export const hymnTransportSpec = 'tests/audit-hymn-network.test.mjs';
export function hymnTransportProblem(read) {
  const spec = read(hymnTransportSpec);
  if (spec === null) return `missing ${hymnTransportSpec}`;
  if (disabledTest(spec)) return `disabled or focused cases in ${hymnTransportSpec}`;
  return null;
}
export const offlineSpec = 'e2e/offline-reload.spec.ts';
export function offlineProblem(read, scripts) {
  const spec = read(offlineSpec);
  if (spec === null) return `missing ${offlineSpec}`;
  if (!scripts?.e2e) return 'missing the e2e script';
  if (disabledTest(spec)) return `disabled or focused cases in ${offlineSpec}`;
  if (!/\bsetOffline\(\s*true\s*\)/.test(spec)) return `${offlineSpec} never goes offline`;
  return null;
}
export const disabledTest = (text) => /\.(?:skip|only|todo|skipIf|runIf|fails)\b|\b(?:skip|only|todo)\s*:/.test(text);
export function pendingStatus(current, introduced, exists = false) {
  return current >= introduced || exists ? 'FAIL' : 'not applicable yet';
}
// Production screen gates (W-64): gate-owned specs in tools/ run against the built app in WebKit.
export const uiGateConfig = 'tools/audit-ui.config.mjs';
export const uiGateSpecs = Object.freeze({ search: 'tools/audit-search-ui.spec.mjs', reader: 'tools/audit-reader-ui.spec.mjs', lyricCard: 'tools/audit-share-card.spec.mjs' });
export function uiGateStatus(current, introduced, exists) {
  if (exists) return 'run';
  return current >= introduced ? 'missing screen' : 'not applicable yet';
}
// Source path matching: ignore directories above the repository root.
export function matchesSourcePath(repoRoot, path, pattern) {
  return pattern.test('/' + relative(repoRoot, path).split(sep).join('/'));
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
  const containsPath = (pattern) => source.some((path) => matchesSourcePath(root, path, pattern));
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
  function uiGate(name, spec, introduced, exists) {
    const status = uiGateStatus(phase, introduced, exists);
    if (status === 'not applicable yet') console.log(`not applicable yet: ${name}`);
    else if (status === 'missing screen') result(name, false, 'screen not built');
    else if (skipWebkit) console.log(`SKIPPED: ${name} — local only; CI WebKit remains mandatory`);
    else result(name, cmd('npx', ['--no-install', 'playwright', 'test', '--config', uiGateConfig, spec]), spec);
  }
  uiGate('Production fixture search: Android top-3', uiGateSpecs.search, gateIntroductions.productionSearch,
    containsPath(/\/ui\/.*search[^/]*\.(?:svelte|[cm]?[jt]sx?)$/i));
  uiGate('Reader repeat marks and VoiceOver', uiGateSpecs.reader, 3, reader);
  uiGate('Lyric card repeat marks and pre-rendered sharing', uiGateSpecs.lyricCard, gateIntroductions.lyricCard, lyricCard);
  const uiGuard = cmd('node', ['tools/audit-ui-ast.mjs']);
  result('UI/Svelte boundary guard regression tests', uiGuard && cmd('node', ['--test', 'tests/audit-ui-ast.test.mjs']));
  if (ui) result('Full UI/Svelte semantic layer boundaries', uiGuard);
  else pending('Full UI/Svelte semantic layer boundaries', gateIntroductions.uiBoundaries);
  if (backup) result('Android-compatible backup round trip', !!pkg.scripts?.['backup:roundtrip'] && cmd('npm', ['run', 'backup:roundtrip']), 'actual Android–web–Android and web–Android–web synthetic cases');
  else pending('Android-compatible backup round trip', 1);
  function dataGate(name, entries, detected, extra) {
    const hasFile = (path) => existsSync(join(root, path));
    const gate = requiredDataSuites(entries, phase, detected, hasFile);
    if (!gate) { console.log(`not applicable yet: ${name}`); return null; }
    const fail = (info) => { result(name, false, info); return false; };
    if (gate.missing.length) return fail(`missing ${gate.missing.join(', ')}`);
    const disabled = gate.tests.filter((file) => disabledTest(readFileSync(join(root, file), 'utf8')));
    if (disabled.length) return fail(`disabled or focused cases in ${disabled.join(', ')}`);
    const unit = cmd('npx', ['--no-install', 'vitest', 'run', '--config', 'vitest.config.ts', ...gate.tests]);
    const ok = unit && (!extra || extra());
    result(name, ok, gate.tests.join(', '));
    return ok;
  }
  dataGate('IndexedDB separation, atomicity and entry keys', phaseTwoDataGates.storage, idb);
  dataGate('Pack verification bypasses and negative tests', phaseTwoDataGates.pack, manifest || pack,
    () => cmd('node', ['tools/compat-check.mjs']));
  const userAgent = source.some((path) => /\buserAgent\b/.test(readFileSync(path, 'utf8')));
  dataGate('Environment detection cases', phaseTwoShellGates.environment,
    userAgent || containsPath(/\/platform\/env[^/]*\.[cm]?[jt]s$/i));
  const worker = dataGate('Service worker never caches pack', phaseTwoShellGates.serviceWorker, sw,
    () => cmd('node', ['tools/sw-contract.mjs', 'dist/sw.js']));
  // Hymn downloads get their own isolation proof before hymnUpdates.ts may exist.
  const isolation = 'Same-origin-only network isolation';
  if (existsSync(join(root, 'src/data/hymnUpdates.ts'))) {
    const transport = dataGate('Hymn transport verification', [{ source: 'src/data/hymnUpdates.ts', test: 'tests/vitest/data-hymn-updates.test.ts' }], true);
    const spec = hymnTransportProblem((path) => existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null);
    const contract = !spec && cmd('node', ['--test', hymnTransportSpec]);
    result(isolation, worker && sourceIssues.length === 0 && transport === true && contract,
      spec ?? 'exact reviewed transport, required tests and built worker');
  } else if (worker === null) console.log(`not applicable yet: ${isolation}`);
  else result(isolation, worker && sourceIssues.length === 0,
    worker ? 'fetch confined to audited files; built worker stays same-origin' : 'service-worker checks did not pass');
  const budgetName = 'Build and size budgets';
  if (phase >= 2 || sw || appShell) result(budgetName, appShell && cmd('node', ['tools/check-budgets.mjs', 'dist']), appShell ? 'built app' : 'missing index.html');
  else console.log(`not applicable yet: ${budgetName}`);
  const offline = 'Playwright WebKit offline reload';
  if (phase >= 2 || sw) {
    const read = (path) => existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null;
    const problem = sw ? offlineProblem(read, pkg.scripts) : 'missing src/sw.ts';
    if (problem) result(offline, false, problem);
    else if (skipWebkit) console.log(`SKIPPED: ${offline} — local only; CI WebKit remains mandatory`);
    else result(offline, cmd('npm', ['run', 'e2e']), offlineSpec);
  } else console.log(`not applicable yet: ${offline}`);
  const uiStrings = 'No hardcoded UI strings';
  if (ui || phase >= gateIntroductions.uiStrings) {
    result(uiStrings, ui && cmd('node', ['tools/audit-ui-strings.mjs']) && cmd('node', ['--test', 'tests/audit-ui-strings.test.mjs']),
      ui ? 'src/ui' : 'missing src/ui');
  } else console.log(`not applicable yet: ${uiStrings}`);
  const checks = [
    ['Robots and security headers', 2, headers],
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
