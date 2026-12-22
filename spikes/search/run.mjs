// Search spike: compare a standalone BM25 scorer with SQLite FTS5; fixture only, never shipped.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { text } from '../../src/domain/normalize.ts';
import { strip } from '../../src/domain/repeatMarks.ts';

const upstream = new URL('../../.upstream/android/', import.meta.url);
const fixtureRoot = new URL('fixtures/', upstream);
const fixtureManifest = JSON.parse(readFileSync(new URL('data/manifest.json', fixtureRoot), 'utf8'));
if (fixtureManifest.fixture !== true) throw new Error('Search spike requires the synthetic fixture');
const packed = spawnSync('python3', ['tool/pack_data.py'], { cwd: upstream, encoding: 'utf8', env: { ...process.env, KUKI_DATA_ROOT: fileURLToPath(fixtureRoot) } });
if (packed.status !== 0) throw new Error('Synthetic fixture pack generation failed');
const pack = JSON.parse(readFileSync(new URL('build/hymns-pack.json', upstream), 'utf8'));
const golden = readFileSync(new URL('fixtures/test-data/golden-search.tsv', upstream), 'utf8').split(/\r?\n/).filter((s) => s && !s.startsWith('#') && !s.startsWith('query\t')).map((s) => { const [q, expected = ''] = s.split('\t'); return { q, expected: expected.split(',').map((x) => x.trim()).filter(Boolean) }; });
const norm = (s) => text(s, pack.normalization);
const people = (s) => [s.work.writer, s.work.composer].filter(Boolean).flatMap((p) => [p.name, ...(p.alsoKnownAs ?? [])]).join(' ');
const songs = new Map(pack.songs.filter((s) => s.status === 'active').map((s) => [s.id, s]));
const entries = pack.books.flatMap((book) => book.entries.flatMap((entry) => {
  const s = songs.get(entry.songId); if (!s) return [];
  const writer = norm(people(s)), title = norm(s.title), first = norm(s.firstLine);
  const body = norm([s.title, s.firstLine, ...s.verses.flat().map(strip), ...(s.chorus ?? []).map(strip), people(s)].join('\n'));
  return [{ key: `${book.id}/${entry.number}`, title, first, writer, body, length: Math.max(0, [...body].length - 2) }];
}));
if (!entries.length || !golden.length) throw new Error('Synthetic fixture corpus or golden set is empty');
const db = new DatabaseSync(':memory:');
db.exec("CREATE VIRTUAL TABLE fts USING fts5(body, tokenize='trigram')");
const insert = db.prepare('INSERT INTO fts(rowid, body) VALUES (?, ?)');
entries.forEach((e, i) => insert.run(i + 1, e.body));
const sql = db.prepare('SELECT rowid, rank FROM fts WHERE fts MATCH ? ORDER BY rank, rowid');
const quote = (q) => `"${q.replaceAll('"', ' ')}"`;
function count(body, q) { let n = 0, i = -1; while ((i = body.indexOf(q, i + 1)) >= 0) n++; return n; }
function tier(e, q) {
  if (e.title.includes(q)) return 1;
  if (e.first.includes(q)) return 2;
  const lyrics = e.writer && e.body.endsWith(e.writer) ? e.body.slice(0, -e.writer.length).trimEnd() : e.body;
  return e.writer.includes(q) && !q.split(' ').filter((x) => x.length >= 3).some((x) => lyrics.includes(x)) ? 4 : 3;
}
const avg = entries.reduce((sum, e) => sum + e.length, 0) / entries.length;
function search(raw) {
  const q = norm(raw); if (q.length < 3) return { js: [], sqlite: [] };
  let terms = [q], rows = sql.all(quote(q));
  if (!rows.length) {
    terms = [...new Set(q.split(' ').filter((x) => x.length >= 3))];
    if (terms.length < 2) return { js: [], sqlite: [] };
    rows = sql.all(terms.map(quote).join(' '));
  }
  const idfs = terms.map((term) => {
    const n = entries.reduce((sum, e) => sum + Number(e.body.includes(term)), 0);
    return Math.max(1e-6, Math.log((entries.length - n + 0.5) / (n + 0.5)));
  });
  const candidates = entries.map((e, index) => ({ e, index })).filter(({ e }) => terms.every((t) => e.body.includes(t)));
  const js = candidates.map(({ e, index }) => ({ key: e.key, tier: tier(e, q), index, score: -terms.reduce((sum, term, i) => {
    const freq = count(e.body, term); return sum + idfs[i] * (freq * 2.2 / (freq + 1.2 * (0.25 + 0.75 * e.length / avg)));
  }, 0) })).sort((a, b) => a.tier - b.tier || a.score - b.score || a.index - b.index).map((r) => r.key);
  const sqlite = rows.map((r) => ({ e: entries[Number(r.rowid) - 1], rank: r.rank })).sort((a, b) => tier(a.e, q) - tier(b.e, q) || a.rank - b.rank).map((r) => r.e.key);
  return { js, sqlite };
}
let sqliteParity = 0, goldenParity = 0, candidateParity = 0;
for (const row of golden) {
  const { js, sqlite } = search(row.q);
  if (JSON.stringify(js.slice(0, 3)) === JSON.stringify(sqlite.slice(0, 3))) sqliteParity++;
  if (JSON.stringify(js.slice(0, 3)) === JSON.stringify(row.expected)) goldenParity++;
  if (js.length === sqlite.length && new Set(js).size === new Set(sqlite).size && js.every((key) => sqlite.includes(key))) candidateParity++;
}
console.log(`Search spike: ${entries.length} synthetic entries; ${golden.length} golden queries.`);
console.log(`Candidate parity: ${candidateParity}/${golden.length}; SQLite top-3: ${sqliteParity}/${golden.length}; fixture golden top-3: ${goldenParity}/${golden.length}.`);
console.log('Reference is local SQLite FTS5, not an Android device; no corpus text or queries are logged.');
db.close();
if (candidateParity !== golden.length || sqliteParity !== golden.length || goldenParity !== golden.length) process.exitCode = 1;
