#!/usr/bin/env node
// Backup round trip: compare web and the pinned Android codec using synthetic data only.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, encode } from '../src/domain/backup.ts';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
// The smoke job verifies source object hashes and Kotlin artifacts before compilation.
execFileSync(process.execPath, ['tools/backup-android-smoke.mjs'], { cwd: root, stdio: 'inherit' });
const cache = join(root, '.upstream/kotlin');
const jars = [
  'kotlin-compiler-embeddable-2.3.21.jar', 'kotlin-daemon-embeddable-2.3.21.jar',
  'kotlin-reflect-1.6.10.jar', 'kotlin-script-runtime-2.3.21.jar',
  'kotlin-serialization-compiler-plugin-embeddable-2.3.21.jar', 'kotlin-stdlib-2.3.21.jar',
  'kotlinx-coroutines-core-jvm-1.8.0.jar', 'kotlinx-serialization-core-jvm-1.13.0.jar',
  'kotlinx-serialization-json-jvm-1.13.0.jar', 'annotations-13.0.jar',
];
const cp = [join(cache, 'classes'), ...jars.map((jar) => join(cache, jar))].join(delimiter);
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
function android(text) {
  const child = spawnSync(java, ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', cp, 'BackupBridgeKt'],
    { input: text, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
  if (child.error || ![0, 2].includes(child.status)) throw new Error('Android backup bridge failed');
  return child;
}
function web(text) {
  const result = parse(text);
  if (result.kind !== 'ok') throw new Error(`Web codec rejected synthetic backup: ${result.kind}`);
  return encode(result.contents);
}
function androidWebAndroid(raw, label) {
  const first = android(raw);
  assert.equal(first.status, 0, `Android rejected ${label}`);
  const webOutput = web(first.stdout);
  assert.equal(webOutput, first.stdout, `Web changed Android ${label}`);
  const final = android(webOutput);
  assert.equal(final.status, 0, `Android rejected web ${label}`);
  assert.equal(final.stdout, first.stdout, `Android changed round-trip ${label}`);
}
function webAndroidWeb(contents, label) {
  const first = encode(contents);
  const androidResult = android(first);
  assert.equal(androidResult.status, 0, `Android rejected web ${label}`);
  assert.equal(androidResult.stdout, first, `Android changed web ${label}`);
  assert.equal(web(androidResult.stdout), first, `Web changed Android ${label}`);
}
const contents = {
  app: 'kuki-labu', format: 2, createdAt: 9223372036854775807n,
  favourites: [{ book: 'alpha', number: 1, addedAt: 12n }, { book: 'beta', number: 1, addedAt: 13n }],
  history: [{ book: 'beta', number: 1, viewedAt: 14n }],
  setlists: [{ name: 'Qux', createdAt: 15n, entries: [{ book: 'alpha', number: 1 }, { book: 'beta', number: 1 }] }],
  chords: [{ book: 'alpha', number: 1, chordPro: '[C]qux', updatedAt: 16n }],
  settings: new Map([['flag', { kind: 'boolean', value: true }], ['size', { kind: 'number', raw: '17' }],
    ['label', { kind: 'string', value: 'zor' }]]),
  collections: [{ name: 'Zor', createdAt: 17n, entries: [{ book: 'beta', number: 1 }] }],
};
webAndroidWeb(contents, 'all row types and settings');
const examples = [
  ['empty version one', '{"app":"kuki-labu","format":1}'],
  ['full content', encode(contents)],
  ['Unicode text', '{"app":"kuki-labu","format":1,"settings":{"note":"æ😀"}}'],
  ['integer edges', '{"app":"kuki-labu","format":1,"createdAt":-9223372036854775808}'],
  ['float compatibility', '{"app":"kuki-labu","format":1,"settings":{"n":1e23}}'],
  ['hexadecimal subnormal', '{"app":"kuki-labu","format":1,"settings":{"n":0x1.0000000000001p-1075}}'],
  ['hexadecimal leading fraction', '{"app":"kuki-labu","format":1,"settings":{"n":0x.8p3}}'],
  ['legacy rounding', '{"app":"kuki-labu","format":1,"settings":{"n":2.4369319274504397e25}}'],
];
for (const [label, input] of examples.filter(([name]) => name.startsWith('hexadecimal'))) {
  const native = android(input);
  assert.equal(native.status, 0, `Android rejected ${label}`);
  assert.equal(web(input), native.stdout, `Web parsed ${label} differently from Android`);
}
for (const [label, input] of examples) androidWebAndroid(input, label);
for (const input of ['{}', '{"app":"wrong","format":1}', '{"app":"kuki-labu","format":3}',
  '{"app":"kuki-labu","format":1,"createdAt":9223372036854775808}']) {
  assert.notEqual(parse(input).kind, 'ok', 'Web accepted invalid synthetic backup');
  assert.equal(android(input).status, 2, 'Android accepted invalid synthetic backup');
}
// Backup differential cases include Kotlin numeric tokens and duplicate-key semantics.
const numericTokens = ['true', 'false', 'null', 'NaN', '+NaN', '-NaN', 'Infinity', '+Infinity', '-Infinity',
  '1e', '1e+', '1e++2', '01', '-0', '18446744073709551615', '18446744073709551616', '-9223372036854775809',
  '1e23', '2.4369319274504397e25', '0x1p-1075', '0x.8p3', '4.9e-324', '1e400', '-1e-400', '1f',
  '-0x1p0F', '0x1.0000000000001p-1075', 'x', '"0x1p0"', '[1]', '{}'];
const batch = numericTokens.map((token) => `{"app":"kuki-labu","format":1,"settings":{"n":${token}}}`);
batch.push('{"app":"kuki-labu","format":1,"favourites":[{"book":"x","number":1},{"book":"x","number":1,"addedAt":2}]}',
  '{"app":"kuki-labu","format":1,"settings":{"a":1,"a":2}}',
  '{"app":"kuki-labu","format":1,"format":99}', '{"app":"kuki-labu","format":99,"format":1}');
const batchRun = spawnSync(java, ['-cp', cp, 'BackupBatchBridgeKt'], {
  input: batch.map((value) => Buffer.from(value).toString('base64')).join('\n') + '\n',
  encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
});
if (batchRun.status !== 0) throw new Error('Android batch backup probe failed');
const expected = batchRun.stdout.trim().split('\n');
for (const [index, input] of batch.entries()) {
  const decoded = parse(input); let actual;
  try { actual = decoded.kind === 'ok' ? `ok:${Buffer.from(encode(decoded.contents)).toString('base64')}` : decoded.kind; }
  catch { actual = 'encodeError'; }
  assert.equal(actual, expected[index], `Android–web synthetic differential mismatch at case ${index}`);
}
console.log(`Android–web backup differential: ${batch.length} synthetic cases match.`);
console.log(`Android–web–Android: ${examples.length} synthetic examples; web–Android–web: all backup sections; invalid inputs rejected.`);
