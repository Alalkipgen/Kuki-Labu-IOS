// Search fixture: exercise the domain phrase index against Android's golden set and SQLite FTS5.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { text } from '../src/domain/normalize.ts';
import { strip } from '../src/domain/repeatMarks.ts';
import { searchPhrase } from '../src/domain/searchIndex.ts';
import { search as searchService } from '../src/domain/searchService.ts';

const upstream = new URL('../.upstream/android/', import.meta.url);
const fixtureRoot = new URL('fixtures/', upstream);
const manifest = JSON.parse(readFileSync(new URL('data/manifest.json', fixtureRoot), 'utf8'));
if (manifest.fixture !== true) throw new Error('Search fixture is not synthetic');
const packed = spawnSync('python3', ['tool/pack_data.py'], { cwd: upstream, encoding: 'utf8', env: { ...process.env, KUKI_DATA_ROOT: fileURLToPath(fixtureRoot) } });
if (packed.status !== 0) throw new Error('Synthetic fixture pack generation failed');
const pack = JSON.parse(readFileSync(new URL('build/hymns-pack.json', upstream), 'utf8'));
const golden = readFileSync(new URL('fixtures/test-data/golden-search.tsv', upstream), 'utf8').split(/\r?\n/)
  .filter((line) => line && !line.startsWith('#') && !line.startsWith('query\t'))
  .map((line) => { const [q, expected = ''] = line.split('\t'); return { q, expected: expected.split(',').map((x) => x.trim()).filter(Boolean) }; });
const norm = (value) => text(value, pack.normalization);
const people = (song) => [song.work.writer, song.work.composer].filter(Boolean).flatMap((p) => [p.name, ...(p.alsoKnownAs ?? [])]).join(' ');
const songs = new Map(pack.songs.filter((song) => song.status === 'active').map((song) => [song.id, song]));
const rows = pack.books.flatMap((book) => book.entries.flatMap((entry) => {
  const song = songs.get(entry.songId); if (!song) return [];
  return [{ summary: { id: song.id, bookId: book.id, number: entry.number, title: song.title, firstLine: song.firstLine },
    title: norm(song.title), first: norm(song.firstLine), writer: norm(people(song)),
    body: norm([song.title, song.firstLine, ...song.verses.flat().map(strip), ...(song.chorus ?? []).map(strip), people(song)].join('\n')) }];
}));
if (!rows.length || !golden.length) throw new Error('Search fixture or golden set is empty');
const key = (summary) => `${summary.bookId}/${summary.number}`;
const db = new DatabaseSync(':memory:');
db.exec("CREATE VIRTUAL TABLE fts USING fts5(body, tokenize='trigram')");
const insert = db.prepare('INSERT INTO fts(rowid, body) VALUES (?, ?)');
rows.forEach((row, index) => insert.run(index + 1, row.body));
const query = db.prepare('SELECT rowid, rank FROM fts WHERE fts MATCH ? ORDER BY rank, rowid');
const quote = (value) => `"${value.replaceAll('"', ' ')}"`;
function sqliteTier(row, q) {
  if (row.title.includes(q)) return 1;
  if (row.first.includes(q)) return 2;
  const lyrics = row.writer && row.body.endsWith(row.writer) ? row.body.slice(0, -row.writer.length).trimEnd() : row.body;
  return row.writer.includes(q) && !q.split(' ').filter((term) => term.length >= 3).some((term) => lyrics.includes(term)) ? 4 : 3;
}
function sqliteResults(q, bookId = null) {
  if (q.length < 3) return [];
  const inBook = (match) => bookId === null || rows[Number(match.rowid) - 1].summary.bookId === bookId;
  let matches = query.all(quote(q)).filter(inBook);
  if (!matches.length) {
    const terms = [...new Set(q.split(' ').filter((term) => term.length >= 3))];
    if (terms.length < 2) return [];
    matches = query.all(terms.map(quote).join(' ')).filter(inBook);
  }
  return matches.map((match) => ({ row: rows[Number(match.rowid) - 1], score: match.rank }))
    .sort((a, b) => sqliteTier(a.row, q) - sqliteTier(b.row, q) || a.score - b.score)
    .map(({ row }) => key(row.summary));
}
let matchedGolden = 0, matchedSqlite = 0, matchedCandidates = 0, matchedService = 0, filteredChecks = 0, filteredMatches = 0;
const books = [...new Set(rows.map((row) => row.summary.bookId))];
for (const example of golden) {
  const q = norm(example.q);
  const actual = searchPhrase(rows, q).map(({ summary }) => key(summary));
  const sqlite = sqliteResults(q);
  for (const bookId of books) {
    const filtered = searchService(rows.map((index) => ({ index, lines: null })), example.q, pack.normalization, bookId).map(({ summary }) => key(summary));
    filteredChecks++;
    if (JSON.stringify(filtered.slice(0, 3)) === JSON.stringify(sqliteResults(q, bookId).slice(0, 3))) filteredMatches++;
  }
  const service = searchService(rows.map((index) => ({ index, lines: null })), example.q, pack.normalization).map(({ summary }) => key(summary));
  if (JSON.stringify(service.slice(0, 3)) === JSON.stringify(example.expected)) matchedService++;
  if (JSON.stringify(actual.slice(0, 3)) === JSON.stringify(example.expected)) matchedGolden++;
  if (JSON.stringify(actual.slice(0, 3)) === JSON.stringify(sqlite.slice(0, 3))) matchedSqlite++;
  if (actual.length === sqlite.length && new Set(actual).size === new Set(sqlite).size && actual.every((id) => sqlite.includes(id))) matchedCandidates++;
}
db.close();
console.log(`Search service: golden top-3 ${matchedService}/${golden.length}; filtered SQLite top-3 ${filteredMatches}/${filteredChecks}.`);
console.log(`Search fixture: ${rows.length} synthetic entries; ${golden.length} queries.`);
console.log(`Domain phrase index: golden top-3 ${matchedGolden}/${golden.length}; SQLite top-3 ${matchedSqlite}/${golden.length}; candidates ${matchedCandidates}/${golden.length}.`);
if (filteredMatches !== filteredChecks || matchedService !== golden.length || matchedGolden !== golden.length || matchedSqlite !== golden.length || matchedCandidates !== golden.length) process.exitCode = 1;
