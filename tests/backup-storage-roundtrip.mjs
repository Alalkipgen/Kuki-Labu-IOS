// Run after npm run backup:roundtrip: actual pinned Android codec -> IndexedDB -> Android.
// The fixture is synthetic; every backed-up setting and row section is checked.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { delimiter, join } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { parse } from '../src/domain/backup.ts';
import { exportBackup, restoreBackup } from '../src/data/backupIO.ts';
import { openDatabase, userSchema } from '../src/data/db.ts';
import { BOOLEAN_KEYS, INTEGER_KEYS, STRING_KEYS } from '../src/models/settings.ts';

const jars = ['kotlin-compiler-embeddable-2.3.21.jar', 'kotlin-daemon-embeddable-2.3.21.jar', 'kotlin-reflect-1.6.10.jar',
  'kotlin-script-runtime-2.3.21.jar', 'kotlin-serialization-compiler-plugin-embeddable-2.3.21.jar', 'kotlin-stdlib-2.3.21.jar',
  'kotlinx-coroutines-core-jvm-1.8.0.jar', 'kotlinx-serialization-core-jvm-1.13.0.jar',
  'kotlinx-serialization-json-jvm-1.13.0.jar', 'annotations-13.0.jar'];
const cache = '.upstream/kotlin';
const cp = [join(cache, 'classes'), ...jars.map((name) => join(cache, name))].join(delimiter);
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
const android = (text) => {
  const result = spawnSync(java, ['-Dfile.encoding=UTF-8', '-cp', cp, 'BackupBridgeKt'], { input: text, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Pinned Android codec failed: ${result.stderr}`);
  return result.stdout;
};
const settings = Object.fromEntries([
  ...BOOLEAN_KEYS.map((key) => [key, true]), ...INTEGER_KEYS.map((key) => [key, 1]),
  ...STRING_KEYS.map((key) => [key, key === 'saved_custom_themes' ? '[]' : key === 'per_song_auto_scroll' ? 'synthetic:1=120' : key === 'recent_searches' ? 'zor' : 'synthetic-value']),
]);
const input = JSON.stringify({ app: 'kuki-labu', format: 2, createdAt: 100,
  favourites: [{ book: 'synthetic', number: 1, addedAt: 10 }, { book: 'synthetic', number: 2, addedAt: 11 }],
  history: [{ book: 'synthetic', number: 2, viewedAt: 12 }],
  setlists: [{ name: 'Synthetic list', createdAt: 13, entries: [{ book: 'synthetic', number: 2 }, { book: 'synthetic', number: 1 }] }],
  chords: [{ book: 'synthetic', number: 1, chordPro: '[C]zor', updatedAt: 14 }],
  collections: [{ name: 'Synthetic group', createdAt: 15, entries: [{ book: 'synthetic', number: 1 }] }], settings });
const first = android(input), decoded = parse(first);
assert.equal(decoded.kind, 'ok');
const database = await openDatabase(userSchema, new IDBFactory());
let id = 0;
const counts = await restoreBackup(database, decoded.contents, 100, () => `synthetic-${++id}`);
assert.deepEqual(counts, { favourites: 2, history: 1, setlists: 1, chords: 1, collections: 1, settings: 23 });
const fromWeb = await exportBackup(database, 100), final = android(fromWeb);
assert.deepEqual(JSON.parse(final), JSON.parse(first));
assert.deepEqual(Object.keys(JSON.parse(final).settings).sort(), [...BOOLEAN_KEYS, ...INTEGER_KEYS, ...STRING_KEYS].sort());
database.close();
console.log('Android → IndexedDB → Android: every row section and all 23 settings matched (synthetic).');
