#!/usr/bin/env node
// Upstream sync: vendor only approved files; fetched fixtures never enter this repo.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const checkout = join(root, '.upstream', 'android');
const lockPath = join(root, 'upstream.lock.json');
const remote = 'https://github.com/Alalkipgen/Kuki-Labu.git';
const fixed = {
  'upstream/strings.xml': 'app/src/main/res/values/strings.xml',
};
const optional = { 'upstream/keys/web-signing.pub': 'tool/keys/web-signing.pub' };
const previousFetched = ['fixtures/data', 'fixtures/test-data/golden-search.tsv', 'app/src/main/res/font', 'tool',
  'app/src/main/java/com/kukilabu/domain/Backup.kt',
  'app/src/main/java/com/kukilabu/domain/SetlistShare.kt',
  'app/src/main/java/com/kukilabu/domain/UiVariantModels.kt',
  'app/src/main/java/com/kukilabu/domain/model/Models.kt',
];
// The Home Screen icon (W-63) is Android's Lyre artwork, the app's default launcher icon.
const fetched = [...previousFetched, 'docs/brand/kuki-labu-lyre-512.png'];
const vectorSource = 'fixtures/test-vectors';
const git = (args, cwd = checkout) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const read = (file) => readFileSync(file);
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const hex = (s, n) => typeof s === 'string' && new RegExp(`^[0-9a-f]{${n}}$`).test(s);

function vendorPath(path, source) {
  return fixed[path] === source || optional[path] === source ||
    (/^upstream\/vectors\/[a-z0-9-]+\.json$/.test(path) && source === `${vectorSource}/${path.split('/').pop()}`);
}
export function validateLock(lock, allowPreviousFetched = false) {
  assert(lock && lock.schema === 1 && lock.repo === 'Alalkipgen/Kuki-Labu', 'Invalid upstream lock schema or repository');
  assert(hex(lock.commit, 40), 'Lock must contain a full commit SHA');
  assert(/^\d+\.\d+\.\d+$/.test(lock.androidVersion), 'Invalid Android release version');
  assert(/^\d{4}-\d{2}-\d{2}$/.test(lock.syncedAt), 'Invalid sync date');
  assert(lock.vendored && lock.fetched && typeof lock.vendored === 'object' && typeof lock.fetched === 'object', 'Missing lock entries');
  for (const [path, item] of Object.entries(lock.vendored)) {
    assert(item && vendorPath(path, item.from) && hex(item.sha256, 64), `Invalid vendored entry: ${path}`);
  }
  for (const [path, source] of Object.entries(fixed)) assert(lock.vendored[path]?.from === source, `Missing ${path}`);
  const found = Object.keys(lock.fetched).sort().join('\n');
  const oldShape = [...previousFetched].sort().join('\n');
  const newShape = [...fetched].sort().join('\n');
  assert(found === newShape || (allowPreviousFetched && found === oldShape), 'Unexpected fetched paths');
  for (const path of Object.keys(lock.fetched)) assert(hex(lock.fetched[path]?.gitSha, 40), `Invalid fetched hash: ${path}`);
}
function filesUnder(dir, prefix = '') {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    assert(!entry.isSymbolicLink(), 'Symlinks are not allowed in upstream/');
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? filesUnder(join(dir, entry.name), name) : [name];
  });
}
export function checkVendor(base, lock, allowPreviousFetched = false) {
  validateLock(lock, allowPreviousFetched);
  const actual = filesUnder(join(base, 'upstream')).map((p) => `upstream/${p}`).sort();
  assert(actual.join('\n') === Object.keys(lock.vendored).sort().join('\n'), 'Vendored file list differs from lock');
  for (const [path, item] of Object.entries(lock.vendored)) {
    assert(sha256(read(join(base, path))) === item.sha256, `Vendored hash mismatch: ${path}`);
  }
}
function objectId(commit, path) {
  const line = git(['ls-tree', commit, '--', path]);
  const match = /^(?:100644 blob|040000 tree) ([0-9a-f]{40})\t/.exec(line);
  assert(match, `Missing or unsupported upstream path: ${path}`);
  return match[1];
}
function prepare() {
  if (!existsSync(join(checkout, '.git'))) {
    mkdirSync(dirname(checkout), { recursive: true });
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--no-checkout', '--single-branch', remote, checkout], { stdio: 'pipe' });
    git(['sparse-checkout', 'init', '--no-cone']);
  }
  assert(git(['remote', 'get-url', 'origin']) === remote, 'Unexpected upstream remote');
  git(['fetch', '--quiet', '--tags', 'origin', 'main']);
}
function resolveMain(ref) {
  assert(/^(?:[0-9a-f]{7,40}|v\d+\.\d+\.\d+)$/.test(ref), 'Use a commit SHA or release tag');
  const commit = git(['rev-parse', '--verify', `${ref}^{commit}`]);
  git(['merge-base', '--is-ancestor', commit, 'origin/main']);
  return commit;
}
function checkoutAt(commit) {
  const patterns = [...fetched.map((p) => `/${p}${p.includes('.') ? '' : '/'}`),
    '/app/src/main/res/values/strings.xml', `/${vectorSource}/`];
  execFileSync('git', ['sparse-checkout', 'set', '--no-cone', '--stdin'], { cwd: checkout, input: patterns.join('\n') + '\n', stdio: ['pipe', 'pipe', 'pipe'] });
  git(['checkout', '--quiet', '--force', '--detach', commit]);
}
function ensureFetched(lock) {
  assert(git(['rev-parse', 'HEAD']) === lock.commit, 'Fetched checkout is not at the locked commit');
  for (const path of fetched) assert(objectId(lock.commit, path) === lock.fetched[path].gitSha, `Fetched object mismatch: ${path}`);
  git(['diff', '--quiet', '--no-ext-diff', 'HEAD', '--', ...fetched]);
  const extras = git(['ls-files', '--others', '--exclude-standard', '--', ...fetched]);
  assert(!extras, 'Untracked files in fetched paths');
}
function verifySource(lock) {
  const expected = { ...fixed };
  for (const [dest, source] of Object.entries(optional)) if (existsSync(join(checkout, source))) expected[dest] = source;
  const dir = join(checkout, vectorSource);
  if (existsSync(dir)) for (const name of readdirSync(dir).sort()) {
    if (/^[a-z0-9-]+\.json$/.test(name)) expected[`upstream/vectors/${name}`] = `${vectorSource}/${name}`;
  }
  assert(Object.keys(expected).sort().join('\n') === Object.keys(lock.vendored).sort().join('\n'), 'Vendored files do not match upstream');
  for (const [dest, source] of Object.entries(expected)) {
    assert(lock.vendored[dest].from === source && lock.vendored[dest].sha256 === sha256(read(join(checkout, source))), `Vendored source mismatch: ${dest}`);
  }
  const tag = git(['tag', '--merged', lock.commit, '--list', 'v[0-9]*', '--sort=-v:refname']).split('\n').find((t) => /^v\d+\.\d+\.\d+$/.test(t));
  assert(tag === `v${lock.androidVersion}`, 'Android release does not match the pin');
}
function loadLock() { return JSON.parse(readFileSync(lockPath, 'utf8')); }
function fetchLocked() {
  const lock = loadLock(); validateLock(lock); checkVendor(root, lock);
  prepare(); assert(resolveMain(lock.commit) === lock.commit, 'Pin is not on upstream main');
  checkoutAt(lock.commit); ensureFetched(lock); verifySource(lock);
  console.log(`Upstream fetch verified at ${lock.commit.slice(0, 12)} (Android ${lock.androidVersion}).`);
}
function sync(ref) {
  if (existsSync(lockPath)) checkVendor(root, loadLock(), true);
  prepare(); const commit = resolveMain(ref); checkoutAt(commit);
  const tag = git(['tag', '--merged', commit, '--list', 'v[0-9]*', '--sort=-v:refname']).split('\n').find((t) => /^v\d+\.\d+\.\d+$/.test(t));
  assert(tag, 'No Android release tag at or before the pin');
  const sources = { ...fixed };
  for (const [dest, source] of Object.entries(optional)) if (existsSync(join(checkout, source))) sources[dest] = source;
  const vectors = join(checkout, vectorSource);
  if (existsSync(vectors)) for (const name of readdirSync(vectors).sort()) {
    if (/^[a-z0-9-]+\.json$/.test(name)) sources[`upstream/vectors/${name}`] = `${vectorSource}/${name}`;
  }
  const vendored = {};
  for (const [dest, source] of Object.entries(sources)) {
    const contents = read(join(checkout, source));
    vendored[dest] = { from: source, sha256: sha256(contents) };
  }
  const fetchedEntries = Object.fromEntries(fetched.map((p) => [p, { gitSha: objectId(commit, p) }]));
  const lock = { schema: 1, repo: 'Alalkipgen/Kuki-Labu', commit, androidVersion: tag.slice(1), syncedAt: new Date().toISOString().slice(0, 10), vendored, fetched: fetchedEntries };
  validateLock(lock); ensureFetched(lock);
  rmSync(join(root, 'upstream'), { recursive: true, force: true });
  for (const [dest, source] of Object.entries(sources)) {
    mkdirSync(dirname(join(root, dest)), { recursive: true });
    writeFileSync(join(root, dest), read(join(checkout, source)));
  }
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
  checkVendor(root, lock);
  console.log(`Upstream sync: ${commit.slice(0, 12)}, Android ${tag.slice(1)}; ${Object.keys(vendored).length} vendored files.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === '--check') { checkVendor(root, loadLock()); console.log('Upstream vendored hashes verified.'); }
    else if (args.length === 1 && args[0] === '--fetch') fetchLocked();
    else if (args.length === 2 && args[0] === '--to') sync(args[1]);
    else throw new Error('Usage: upstream-sync.mjs --check | --fetch | --to <commit-or-tag>');
  } catch (error) { console.error(`Upstream sync failed: ${error.message.split('\n')[0]}`); process.exitCode = 1; }
}
