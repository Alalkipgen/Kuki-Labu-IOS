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
  const { parseKotlinLong } = await import('../src/domain/kotlinInteger.ts');
  const { parseKotlinJson } = await import('../src/domain/kotlinJson.ts');
  const { parseOrderedJson, prettyOrderedJson } = await import('../src/domain/orderedJson.ts');
  checkSources();
  const jars = await jarFiles();
  const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
  const version = spawnSync(java, ['-version'], { encoding: 'utf8' });
  if (version.status !== 0 || !/version "17(?:[."])/.test(version.stderr + version.stdout)) {
    throw new Error('Android backup compatibility requires Java 17');
  }
  const cp = jars.join(delimiter);
  const plugin = jars.find((path) => path.includes('serialization-compiler-plugin'));
  if (!plugin) throw new Error('Missing Kotlin serialization compiler');
  rmSync(classes, { recursive: true, force: true }); mkdirSync(classes, { recursive: true });
  execFileSync(java, ['-cp', cp, 'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler', '-no-stdlib', '-no-reflect', `-Xplugin=${plugin}`,
    '-classpath', cp, '-d', classes, ...sources.map((path) => join(android, path)), join(root, 'tests/kotlin/BackupBridge.kt'), join(root, 'tests/kotlin/JsonBridge.kt'), join(root, 'tests/kotlin/HexFloatBridge.kt'), join(root, 'tests/kotlin/DoubleStringBridge.kt'), join(root, 'tests/kotlin/BackupBatchBridge.kt'), join(root, 'tests/kotlin/VariantBridge.kt'), join(root, 'tests/kotlin/SettingValuesBridge.kt')], { stdio: ['ignore', 'pipe', 'pipe'] });
  const run = (input) => execFileSync(java, ['-cp', [classes, ...jars].join(delimiter), 'BackupBridgeKt'], { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 10 * 1024 * 1024 });
  const input = JSON.stringify({ app: 'kuki-labu', format: 1, favourites: [{ book: 'synthetic', number: 3 }] });
  const output = run(input); const parsed = JSON.parse(output);
  if (parsed.app !== 'kuki-labu' || parsed.format !== 1 || parsed.favourites?.[0]?.book !== 'synthetic' || parsed.favourites?.[0]?.number !== 3 || run(output) !== output) {
    throw new Error('Android codec synthetic smoke test failed');
  }
  // Integer compatibility: compare with the pinned Kotlin codec, never a simulated Android implementation.
  const integerTokens = ['0', '-0', '001', '-001', '1e2', '10e-1', '-10e-1', '1e', '1e++2', '1e-+2', '1e+', '1e1-2', '0e-100000',
    '1e-2147483649', '-92233720368547758080e-1', '9223372036854775807', '-9223372036854775808',
    '1.0', '+1', 'hello', '1e-1', '1e999', '0e99999', '9223372036854775808', '-9223372036854775809',
    '9223372036854775807e0', '--1'];
  for (const token of integerTokens) {
    for (const quoted of [false, true]) {
      const text = `{"app":"kuki-labu","format":1,"createdAt":${quoted ? JSON.stringify(token) : token}}`;
      const child = spawnSync(java, ['-cp', [classes, ...jars].join(delimiter), 'BackupBridgeKt'],
        { input: text, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
      if (child.error || ![0, 2].includes(child.status)) throw new Error('Android integer compatibility probe failed to run');
      const expected = parseKotlinLong(token);
      const actual = child.status === 0 ? child.stdout.match(/"createdAt":\s*(-?\d+)(?:,|\s)/)?.[1] : null;
      if ((expected === null ? null : String(expected)) !== actual) throw new Error(`Android integer compatibility mismatch for synthetic token ${token}`);
    }
  }
  const formatInputs = [input, '{"app":"kuki-labu","format":2,"createdAt":9223372036854775807,"settings":{"3":2,"2":1},"setlists":[{"name":"qux","entries":[{"book":"synthetic","number":3}]}],"collections":[{"name":"zor","entries":[]}]}', JSON.stringify({ app: 'kuki-labu', format: 1, settings: { text: 'qux"\n😀\u2028' }, setlists: [{ name: 'z/🙃', entries: [] }] })];
  for (const synthetic of formatInputs) {
    const androidOutput = run(synthetic);
    if (prettyOrderedJson(parseOrderedJson(androidOutput)) !== androidOutput) throw new Error('Android ordered JSON formatting mismatch');
  }
  // UI variants: compare synthetic codec cases with pinned Android, in addition to shared vectors.
  const variants = await import('../src/domain/uiVariants.ts');
  const variantFields = ['cardStyle', 'sliderStyle', 'glassBlurDp', 'showRecentlyViewed', 'hymnOfDayOnHome',
    'iconPack', 'listDensity', 'lyricsVerseStyle'];
  const variantValues = [null, 'GLASS', 'COZY', 'UNKNOWN', 'false', 'TRUE', true, false, 0, 1, -5, 2.3, 2147483648, [], {}, '15'];
  const variantCases = ['{}', 'null', '[]', '', '{\"cardStyle\":\"GLASS\",\"glassBlurDp\":2e1}',
    '{\"cardStyle\":\"GLASS\",\"showRecentlyViewed\":null}'];
  for (const field of variantFields) for (const value of variantValues) variantCases.push(JSON.stringify({ cardStyle: 'GLASS', [field]: value }));
  const baseTheme = { id: 'theme', name: 'sample', baseStyleName: 'STYLE', overrides: {} };
  const themeCases = ['[]', '{}', 'null', '', JSON.stringify([baseTheme])];
  for (const key of Object.keys(baseTheme)) for (const value of [null, 'sample', 123, true, {}, [], false]) {
    themeCases.push(JSON.stringify([{ ...baseTheme, [key]: value }]));
  }
  for (const [mode, cases] of [['overrides', variantCases], ['themes', themeCases], ['choices', variantCases]]) {
    const child = spawnSync(java, ['-cp', [classes, ...jars].join(delimiter), 'VariantBridgeKt', mode],
      { input: cases.join('\n') + '\n', encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1024 * 1024 });
    if (child.status !== 0) throw new Error('Android UI variants probe failed');
    const expected = child.stdout.trim().split('\n');
    if (expected.length !== cases.length) throw new Error('Android UI variants probe returned incomplete output');
    for (const [index, input] of cases.entries()) {
      const value = variants.parseOverrides(input);
      const actual = mode === 'themes' ? variants.serializeSavedThemes(variants.parseSavedThemes(input))
        : mode === 'choices' ? `${variants.hasCustomizations(value)}|${variants.hasThemeCustomizations(value)}|` +
          `${variants.serializeOverrides(variants.readerChoicesOnly(value))}|${variants.serializeOverrides(variants.keptAcrossPresets(value))}`
        : variants.serializeOverrides(value);
      if (actual !== expected[index]) throw new Error(`Android UI variants mismatch in ${mode} synthetic case ${index}`);
    }
    console.log(`UI variants ${mode}: ${cases.length} synthetic cases match Kotlin.`);
  }
  // Settings restore: compare input literal types with Android Backup.settingValues.
  const { parse: parseBackup } = await import('../src/domain/backup.ts');
  const { restore: restoreSettings } = await import('../src/domain/settingsRestore.ts');
  const settingNumbers = ['0', '00', '01', '1', '-1', '+1', '10', '100', '99999999999999999999',
    '2147483647', '2147483648', '-2147483648', '0.1', '1.0'];
  const settingExponents = ['e', 'E', 'e0', 'e1', 'e+1', 'e-1', 'e++2', 'e1-2', 'e--1', 'e999', 'e-999'];
  const settingTokens = [...new Set([...settingNumbers, ...settingNumbers.flatMap((v) => settingExponents.map((e) => v + e)),
    'true', 'false', 'TRUE', 'False', 'null', '"true"', '"sample"', 'sample', 'NaN', '100e-1', '[]', '{}'])];
  const settingTypes = { show_solfa: 'boolean', theme: 'string', reader_text_step: 'number' };
  const settingCases = Object.keys(settingTypes).flatMap((key) => settingTokens.map((token) => ({ key,
    text: `{\"app\":\"kuki-labu\",\"format\":1,\"settings\":{\"${key}\":${token}}}` })));
  const settingProbe = spawnSync(java, ['-cp', [classes, ...jars].join(delimiter), 'SettingValuesBridgeKt'],
    { input: settingCases.map((item) => item.text).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1024 * 1024 });
  if (settingProbe.status !== 0) throw new Error('Android setting-values probe failed');
  const settingExpected = settingProbe.stdout.trim().split('\n').map((line) => JSON.parse(line));
  if (settingExpected.length !== settingCases.length) throw new Error('Android setting-values probe incomplete');
  for (const [index, { key, text }] of settingCases.entries()) {
    const decoded = parseBackup(text);
    const actual = decoded.kind === 'ok' ? restoreSettings({}, decoded.contents.settings).settings : {};
    const candidate = settingExpected[index]?.[key], type = settingTypes[key];
    const expected = typeof candidate === type && (type !== 'number' || Number.isInteger(candidate)) ? { [key]: candidate } : {};
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Android setting-values mismatch at synthetic case ${index}`);
  }
  console.log(`Settings restore types: ${settingCases.length} synthetic cases match Kotlin.`);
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
  // Backup hexadecimal parsing: compare raw binary64 bits with Java, including long tails.
  const { javaHexFloat } = await import('../src/domain/javaHexFloat.ts');
  const hexValues = ['0x.8p3', '0x1p-1075', '0x1.0000000000001p-1075', '-0x1p-1075',
    '0x1.fffffffffffff8p1023', '0x1p99999999999999999999', '0x.p2'];
  let state = 0x49815274;
  const random = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return state >>> 0; };
  for (let i = 0; i < 2048; i++) {
    let digits = ''; const length = 1 + random() % 100;
    for (let j = 0; j < length; j++) digits += (random() % 16).toString(16);
    const point = random() % (length + 1), exponent = random() % 2301 - 1150;
    hexValues.push(`${random() % 2 ? '-' : ''}0x${digits.slice(0, point)}.${digits.slice(point)}p${exponent}`);
  }
  const hexProbe = spawnSync(java, ['-cp', [classes, ...jars].join(delimiter), 'HexFloatBridgeKt'],
    { input: hexValues.join('\n') + '\n', encoding: 'utf8', maxBuffer: 1024 * 1024 });
  if (hexProbe.status !== 0) throw new Error('Java hexadecimal number probe failed');
  const hexExpected = hexProbe.stdout.trim().split('\n');
  const floatBytes = new DataView(new ArrayBuffer(8));
  for (const [index, input] of hexValues.entries()) {
    const value = javaHexFloat(input);
    if (value !== null) floatBytes.setFloat64(0, value);
    const actual = value === null ? 'invalid' : floatBytes.getBigUint64(0).toString(16).padStart(16, '0');
    if (actual !== hexExpected[index]) throw new Error(`Java hexadecimal compatibility mismatch at synthetic case ${index}`);
  }
  console.log(`Backup hexadecimal parsing: ${hexValues.length} synthetic cases match Java.`);
  // Decimal formatting: binary boundaries and deterministic random Java binary64 values.
  const { javaDouble } = await import('../src/domain/javaDouble.ts');
  const decimalBits = [1n, 0x7fefffffffffffffn, 0x44b52d02c7e14af6n];
  for (let e = 1; e < 2047; e++) {
    const power = BigInt(e) << 52n;
    decimalBits.push(power - 1n, power, power + 1n);
  }
  let random64 = 0x123456789abcdefn; const mask64 = (1n << 64n) - 1n;
  for (let i = 0; i < 4096; i++) {
    random64 ^= (random64 << 13n) & mask64; random64 ^= random64 >> 7n;
    random64 ^= (random64 << 17n) & mask64; random64 &= mask64;
    decimalBits.push(i < 2048 ? (1107n << 52n) | (random64 & ((1n << 52n) - 1n)) : random64);
  }
  const decimalProbe = spawnSync(java, ['-cp', [classes, ...jars].join(delimiter), 'DoubleStringBridgeKt'],
    { input: decimalBits.map((bits) => bits.toString(16)).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1024 * 1024 });
  if (decimalProbe.status !== 0) throw new Error('Java decimal formatting probe failed');
  const decimalExpected = decimalProbe.stdout.trim().split('\n');
  for (const [index, bits] of decimalBits.entries()) {
    floatBytes.setBigUint64(0, bits);
    if (javaDouble(floatBytes.getFloat64(0)) !== decimalExpected[index]) {
      throw new Error(`Java decimal formatting mismatch at synthetic case ${index}`);
    }
  }
  console.log(`Backup decimal formatting: ${decimalBits.length} synthetic cases match Java.`);
  console.log(`Backup JSON lexer: ${jsonCases.length} synthetic cases match Kotlin JSON.`);
  console.log(`Android ordered JSON formatting: ${formatInputs.length} synthetic examples match pinned Kotlin.`);
  console.log(`Android backup integer compatibility: ${integerTokens.length * 2} synthetic cases match pinned Kotlin.`);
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
