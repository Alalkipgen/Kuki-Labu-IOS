#!/usr/bin/env node
// Backup interoperability: compile the pinned Android codec and exercise synthetic JSON only.
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:https';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const android = join(root, '.upstream/android');
const cache = join(root, '.upstream/kotlin');
const classes = join(cache, 'classes');
const bases = ['https://repo.maven.apache.org/maven2/', 'https://repo1.maven.org/maven2/',
  'https://maven-central.storage-download.googleapis.com/maven2/'];
const artifacts = [
  ['org/jetbrains/kotlin/kotlin-compiler-embeddable/2.3.21/kotlin-compiler-embeddable-2.3.21.jar', 'd3e70fb011675e77ef00f1a68918d3cd91eed26058977d1e3ea2a37a293233af'],
  ['org/jetbrains/kotlin/kotlin-daemon-embeddable/2.3.21/kotlin-daemon-embeddable-2.3.21.jar', '222fc10a3c22e74d30369bf8a0ca6c4f9372eac7d4a0081e290c256fa4d30fb2'],
  ['org/jetbrains/kotlin/kotlin-reflect/1.6.10/kotlin-reflect-1.6.10.jar', '3277ac102ae17aad10a55abec75ff5696c8d109790396434b496e75087854203'],
  ['org/jetbrains/kotlin/kotlin-script-runtime/2.3.21/kotlin-script-runtime-2.3.21.jar', 'ec61bf1229c837fa9f4255f34ca69816138b73158e7ae9b8d964cf92ca6dfd2e'],
  ['org/jetbrains/kotlin/kotlin-serialization-compiler-plugin-embeddable/2.3.21/kotlin-serialization-compiler-plugin-embeddable-2.3.21.jar', '542a36fe5ae5c35b7bb4cc297100f3634d3b5f97c7b5f78ce443621830bbbef4'],
  ['org/jetbrains/kotlin/kotlin-stdlib/2.3.21/kotlin-stdlib-2.3.21.jar', '6f64eac736db9434dd6925b4a518b9d1d17177652320c37916cf9ba3ce7d7d7a'],
  ['org/jetbrains/kotlinx/kotlinx-coroutines-core-jvm/1.8.0/kotlinx-coroutines-core-jvm-1.8.0.jar', '9860906a1937490bf5f3b06d2f0e10ef451e65b95b269f22daf68a3d1f5065c5'],
  ['org/jetbrains/kotlinx/kotlinx-serialization-core-jvm/1.13.0/kotlinx-serialization-core-jvm-1.13.0.jar', 'db2eb98f585a408970ce726af9dfbaccbdfe5df498ccd9dba9918d208974302d'],
  ['org/jetbrains/kotlinx/kotlinx-serialization-json-jvm/1.13.0/kotlinx-serialization-json-jvm-1.13.0.jar', '389b0dd9b4b952db889c160a2478b1cbe54680804f5315756108389dbe9df251'],
  ['org/jetbrains/annotations/13.0/annotations-13.0.jar', 'ace2a10dc8e2d5fd34925ecac03e4988b2c0f851650c94b8cef49ba1bd111478'],
];
const sources = [
  'app/src/main/java/com/kukilabu/domain/Backup.kt',
  'app/src/main/java/com/kukilabu/domain/SetlistShare.kt',
  'app/src/main/java/com/kukilabu/domain/UiVariantModels.kt',
  'app/src/main/java/com/kukilabu/domain/model/Models.kt',
];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: android, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function checkSources() {
  const lock = JSON.parse(readFileSync(join(root, 'upstream.lock.json'), 'utf8'));
  if (git('rev-parse', 'HEAD') !== lock.commit) throw new Error('Android checkout is not at the locked commit');
  for (const path of sources) {
    const file = join(android, path);
    if (!lstatSync(file).isFile() || lstatSync(file).isSymbolicLink()) throw new Error('Invalid pinned source file');
    const expected = lock.fetched?.[path]?.gitSha;
    if (!expected || git('rev-parse', `${lock.commit}:${path}`) !== expected || git('hash-object', file) !== expected) {
      throw new Error(`Pinned Android source mismatch: ${path}`);
    }
  }
}
function download(url) {
  return new Promise((resolveDownload, reject) => {
    const request = get(url, (response) => {
      if (response.statusCode !== 200) {
        let redirect = '';
        try {
          if (response.headers.location) {
            const destination = new URL(response.headers.location, url);
            redirect = `; redirect to ${destination.protocol}//${destination.hostname}`;
          }
        } catch { redirect = '; invalid redirect'; }
        response.resume(); reject(new Error(`Artifact request failed: ${response.statusCode}${redirect}`)); return;
      }
      const chunks = []; let total = 0;
      response.on('data', (chunk) => { total += chunk.length; if (total > 128 * 1024 * 1024) response.destroy(new Error('Artifact too large')); else chunks.push(chunk); });
      response.on('end', () => resolveDownload(Buffer.concat(chunks)));
      response.on('error', reject);
    });
    request.setTimeout(60000, () => request.destroy(new Error('Artifact download timed out')));
    request.on('error', reject);
  });
}
async function jarFiles() {
  mkdirSync(cache, { recursive: true });
  const result = [];
  for (const [path, expected] of artifacts) {
    const dest = join(cache, path.split('/').at(-1));
    if (existsSync(dest) && (!lstatSync(dest).isFile() || lstatSync(dest).isSymbolicLink())) throw new Error('Invalid artifact cache entry');
    let bytes;
    if (existsSync(dest)) bytes = readFileSync(dest);
    else {
      const errors = [];
      for (const base of bases) {
        try { bytes = await download(base + path); break; }
        catch (error) { errors.push(`${new URL(base).hostname}: ${error.message}`); }
      }
      if (!bytes) throw new Error(`Kotlin artifact unavailable: ${errors.join('; ')}`);
    }
    if (hash(bytes) !== expected) throw new Error(`Kotlin artifact integrity mismatch: ${path.split('/').at(-1)}`);
    if (!existsSync(dest)) writeFileSync(dest, bytes, { flag: 'wx' });
    result.push(dest);
  }
  return result;
}
try {
  const { encode } = await import('../src/domain/backupEncode.ts');
  const { parseKotlinLong } = await import('../src/domain/kotlinInteger.ts');
  const { parseKotlinJson } = await import('../src/domain/kotlinJson.ts');
  const { parseOrderedJson, prettyOrderedJson } = await import('../src/domain/orderedJson.ts');
  checkSources();
  const jars = await jarFiles();
  const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
  const cp = jars.join(delimiter);
  const plugin = jars.find((path) => path.includes('serialization-compiler-plugin'));
  if (!plugin) throw new Error('Missing Kotlin serialization compiler');
  rmSync(classes, { recursive: true, force: true }); mkdirSync(classes, { recursive: true });
  execFileSync(java, ['-cp', cp, 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler', '-no-stdlib', '-no-reflect', `-Xplugin=${plugin}`,
    '-classpath', cp, '-d', classes, ...sources.map((path) => join(android, path)), join(root, 'tests/kotlin/BackupBridge.kt'), join(root, 'tests/kotlin/JsonBridge.kt')], { stdio: ['ignore', 'pipe', 'pipe'] });
  const run = (input) => execFileSync(java, ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', [classes, ...jars].join(delimiter), 'BackupBridgeKt'], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 10 * 1024 * 1024 });
  const input = JSON.stringify({ app: 'kuki-labu', format: 1, favourites: [{ book: 'synthetic', number: 3 }] });
  const output = run(input); const parsed = JSON.parse(output);
  if (parsed.app !== 'kuki-labu' || parsed.format !== 1 || parsed.favourites?.[0]?.book !== 'synthetic' || parsed.favourites?.[0]?.number !== 3 || run(output) !== output) {
    throw new Error('Android codec synthetic smoke test failed');
  }
  // Integer compatibility: compare with the pinned Kotlin codec, never a simulated Android implementation.
  const integerTokens = ['0', '-0', '001', '-001', '1e2', '10e-1', '-10e-1', '1e', '0e-100000',
    '1e+2', '1e1-2', '1e++2', '1e+', '1e-', '1e-2147483649', '-92233720368547758080e-1', '9223372036854775807', '-9223372036854775808',
    '1.0', '+1', 'hello', '1e-1', '1e999', '0e99999', '9223372036854775808', '-9223372036854775809',
    '9223372036854775807e0', '--1'];
  // Backup validation: verify the owner's strict exceptions against Android rather than hiding them.
  const androidAcceptsMalformed = new Map([['1e', '1'], ['1e++2', '100'], ['1e+', '1'], ['1e-', '1']]);
  for (const token of integerTokens) {
    for (const quoted of [false, true]) {
      const text = `{"app":"kuki-labu","format":1,"createdAt":${quoted ? JSON.stringify(token) : token}}`;
      const child = spawnSync(java, ['-cp', [classes, ...jars].join(delimiter), 'BackupBridgeKt'],
        { input: text, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
      if (child.error || ![0, 2].includes(child.status)) throw new Error('Android integer compatibility probe failed to run');
      const expected = parseKotlinLong(token);
      const actual = child.status === 0 ? child.stdout.match(/"createdAt":\s*(-?\d+)(?:,|\s)/)?.[1] : null;
      if (androidAcceptsMalformed.has(token)) {
        if (expected !== null || actual !== androidAcceptsMalformed.get(token)) throw new Error(`Backup exponent validation divergence changed for synthetic token ${token}`);
      } else if ((expected === null ? null : String(expected)) !== actual) throw new Error(`Android integer compatibility mismatch for synthetic token ${token}`);
    }
  }
  const formatInputs = [input, '{"app":"kuki-labu","format":2,"createdAt":9223372036854775807,"settings":{"3":2,"2":1},"setlists":[{"name":"qux","entries":[{"book":"synthetic","number":3}]}],"collections":[{"name":"zor","entries":[]}]}', JSON.stringify({ app: 'kuki-labu', format: 1, settings: { text: 'qux"\n😀\u2028' }, setlists: [{ name: 'z/🙃', entries: [] }] })];
  for (const synthetic of formatInputs) {
    const androidOutput = run(synthetic);
    if (prettyOrderedJson(parseOrderedJson(androidOutput)) !== androidOutput) throw new Error('Android ordered JSON formatting mismatch');
  }
  // Backup JSON lexer: compare synthetic structures with Kotlin's actual JSON parser.
  const jsonCases = ['{}', '[]', 'null', 'true', 'false', 'foo', '001', '1e', '"text"', '"line\nnext"',
    '"\\u0061"', '"\\uD800"', '"bad\\x"', 'bad\\token', '{"3":1,"2":"two","3":3}',
    '{"x":1,}', '[1,]', '{x:1}', '{"x":null}', '{"x":[true,"ok"]}'];
  const jsonInput = jsonCases.map((value) => JSON.stringify(value)).join('\n') + '\n';
  const probe = spawnSync(java, ['-Dfile.encoding=UTF-8', '-cp', [classes, ...jars].join(delimiter), 'JsonBridgeKt'],
    { input: jsonInput, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1024 * 1024 });
  if (probe.status !== 0) throw new Error('Kotlin JSON parser probe failed');
  const expectedJson = probe.stdout.trim().split('\n').map((line) => JSON.parse(line));
  function project(node) {
    if (node.kind === 'object') return ['object', [...node.entries].map(([key, value]) => [key, project(value)])];
    if (node.kind === 'array') return ['array', node.items.map(project)];
    return ['primitive', node.quoted, Array.from({ length: node.text.length }, (_, i) => node.text.charCodeAt(i))];
  }
  for (const [index, input] of jsonCases.entries()) {
    let actual;
    try { actual = [true, project(parseKotlinJson(input))]; } catch { actual = [false]; }
    if (JSON.stringify(actual) !== JSON.stringify(expectedJson[index])) throw new Error(`Kotlin JSON lexer mismatch at synthetic case ${index}`);
  }
  // Backup encoding: compare TypeScript bytes directly with the pinned Android codec.
  const webSamples = [
    { app: 'kuki-labu', format: 1, createdAt: 0n, favourites: [], history: [], setlists: [], chords: [], settings: new Map(), collections: [] },
    { app: 'kuki-labu', format: 2, createdAt: 123n,
      favourites: [{ book: 'synthetic', number: 3, addedAt: 10n }],
      history: [{ book: 'synthetic', number: 4, viewedAt: 20n }],
      setlists: [{ name: 'Qux', createdAt: 30n, entries: [{ book: 'synthetic', number: 3 }] }],
      chords: [{ book: 'synthetic', number: 3, chordPro: '[C]qux', updatedAt: 40n }],
      settings: new Map([['reader_text_step', { kind: 'number', raw: '3' }], ['keep_screen_on', { kind: 'boolean', value: true }]]),
      collections: [{ name: 'Zor', createdAt: 50n, entries: [{ book: 'synthetic', number: 3 }] }] },
    { app: 'kuki-labu', format: 1, createdAt: -9223372036854775808n, favourites: [], history: [], setlists: [], chords: [], settings: new Map([['text', { kind: 'string', value: 'Qux\n😀' }]]), collections: [] },
  ];
  const androidInputs = [
    '{"app":"kuki-labu","format":1}',
    '{"app":"kuki-labu","format":2,"createdAt":123,"favourites":[{"book":"synthetic","number":3,"addedAt":10}],"history":[{"book":"synthetic","number":4,"viewedAt":20}],"setlists":[{"name":"Qux","createdAt":30,"entries":[{"book":"synthetic","number":3}]}],"chords":[{"book":"synthetic","number":3,"chordPro":"[C]qux","updatedAt":40}],"settings":{"reader_text_step":3,"keep_screen_on":true},"collections":[{"name":"Zor","createdAt":50,"entries":[{"book":"synthetic","number":3}]}]}',
    '{"app":"kuki-labu","format":1,"createdAt":-9223372036854775808,"settings":{"text":"Qux\\n😀"}}'
  ];
  for (let i = 0; i < webSamples.length; i++) {
    if (encode(webSamples[i]) !== run(androidInputs[i])) throw new Error(`Android backup encoding mismatch for synthetic case ${i}`);
  }
  console.log(`Backup encoding: ${webSamples.length} synthetic examples match Android bytes.`);
  console.log(`Backup JSON lexer: ${jsonCases.length} synthetic cases match Kotlin JSON.`);
  console.log(`Android ordered JSON formatting: ${formatInputs.length} synthetic examples match pinned Kotlin.`);
  console.log(`Android backup integer validation: ${integerTokens.length * 2} synthetic cases checked; malformed exponent exceptions are explicitly verified.`);
  console.log('Android backup codec smoke: pinned Kotlin source, synthetic JSON, stable encode/decode. Web interoperability not yet tested.');
} catch (error) {
  const message = error.message.split('\n')[0];
  console.error(`Android backup codec smoke failed: ${message}`);
  if (process.env.GITHUB_ACTIONS) {
    const escaped = message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
    console.error(`::error title=Android backup codec smoke::${escaped}`);
  }
  process.exitCode = 1;
}
