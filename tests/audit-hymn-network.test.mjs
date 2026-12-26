import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { HYMN_NETWORK_SOURCE } from '../tools/hymn-network-contract.mjs';

function transport(fetch, production = false, location = { protocol: 'https:', hostname: 'kuki-labu.pages.dev', port: '' }, timers = { setTimeout, clearTimeout }) {
  const source = HYMN_NETWORK_SOURCE.replace('import.meta.env.PROD', production ? 'true' : 'false');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, fetch, location, Uint8Array, Error, Number, Promise, AbortController, ...timers });
  return exports.readHymnResource;
}

// Synthetic timers: the idle timeout fires only when a test says so.
function idleTimers() {
  const live = new Map();
  let next = 0;
  return {
    setTimeout: (run, ms) => { live.set(++next, { run, ms }); return next; },
    clearTimeout: (id) => { live.delete(id); },
    live,
    fire() { const [id, entry] = [...live].at(-1); live.delete(id); entry.run(); },
  };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('reviewed hymn transport requests only fixed same-origin resources without redirects or credentials', async () => {
  const calls = [];
  const read = transport(async (path, options) => { calls.push([path, { ...options }]); return new Response(new Uint8Array([1, 2])); });
  for (const name of ['manifest.json', 'manifest.json.sig', 'hymns-v7-1234abcd.klp']) assert.deepEqual([...await read(name)], [1, 2]);
  assert.deepEqual(calls.map(([path]) => path), ['/pack/manifest.json', '/pack/manifest.json.sig', '/pack/hymns-v7-1234abcd.klp']);
  for (const [, options] of calls) {
    assert.ok(options.signal instanceof AbortSignal);
    assert.deepEqual({ ...options, signal: undefined }, { method: 'GET', mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: undefined });
  }
  for (const name of ['../manifest.json', '//example.org/x', 'https://example.org/x', 'manifest.json?x', 'hymns-v1-1234abcd.klp\n', 'hymns-v0-1234abcd.klp', 'hymns-v1-1234abcd.klp%2f', null]) {
    await assert.rejects(read(name));
  }
  assert.equal(calls.length, 3);
});

test('reviewed hymn transport enforces production origin, status and streaming limits', async () => {
  let calls = 0;
  const bad = transport(async () => { calls++; return new Response('ok'); }, true, { protocol: 'https:', hostname: 'example.org', port: '' });
  await assert.rejects(bad('manifest.json')); assert.equal(calls, 0);
  for (const origin of [{ protocol: 'http:', hostname: 'kuki-labu.pages.dev', port: '' },
    { protocol: 'https:', hostname: 'kuki-labu.pages.dev', port: '8443' }]) {
    await assert.rejects(transport(async () => { calls++; return new Response('ok'); }, true, origin)('manifest.json'));
  }
  assert.equal(calls, 0);
  const permitted = transport(async () => new Response('ok'), true);
  assert.equal(new TextDecoder().decode(await permitted('manifest.json')), 'ok');
  await assert.rejects(transport(async () => new Response('', { status: 404 }))('manifest.json'));
  await assert.rejects(transport(async () => new Response('x', { headers: { 'content-length': '1025' } }))('manifest.json.sig'));
  await assert.rejects(transport(async () => new Response(new Uint8Array(1025)))('manifest.json.sig'));
  assert.equal((await transport(async () => new Response(new Uint8Array(1024)))('manifest.json.sig')).length, 1024);
  await assert.rejects(transport(async () => { throw new Error('redirect'); })('manifest.json'));
  await assert.rejects(transport(async () => new Response(null))('manifest.json'));
});

test('reviewed hymn transport aborts a fetch whose response never starts', async () => {
  const timers = idleTimers();
  let signal;
  const read = transport((path, options) => { signal = options.signal; return new Promise(() => {}); }, false, undefined, timers);
  const pending = read('manifest.json');
  await settle();
  assert.equal(timers.live.size, 1);
  assert.equal([...timers.live.values()][0].ms, 30000);
  timers.fire();
  await assert.rejects(pending, /Resource stalled/);
  assert.equal(signal.aborted, true);
  assert.equal(timers.live.size, 0);
});

test('reviewed hymn transport restarts the idle limit for every chunk and aborts a stalled stream', async () => {
  const timers = idleTimers();
  let signal, cancelled = false, body;
  const stream = new ReadableStream({ start(controller) { body = controller; }, cancel() { cancelled = true; } });
  const read = transport((path, options) => { signal = options.signal; return Promise.resolve(new Response(stream)); }, false, undefined, timers);
  const pending = read('hymns-v7-1234abcd.klp');
  await settle();
  body.enqueue(new Uint8Array([1, 2]));
  await settle();
  // Data arrived, so only one fresh limit is running for the next chunk.
  assert.equal(timers.live.size, 1);
  body.enqueue(new Uint8Array([3]));
  await settle();
  assert.equal(timers.live.size, 1);
  timers.fire();
  await assert.rejects(pending, /Resource stalled/);
  assert.equal(signal.aborted, true);
  assert.equal(cancelled, true);
  assert.equal(timers.live.size, 0);
});

test('reviewed hymn transport leaves no timer behind after a complete or refused read', async () => {
  const timers = idleTimers();
  assert.deepEqual([...await transport(async () => new Response(new Uint8Array([4, 5])), false, undefined, timers)('manifest.json')], [4, 5]);
  assert.equal(timers.live.size, 0);
  await assert.rejects(transport(async () => new Response(new Uint8Array(1025)), false, undefined, timers)('manifest.json.sig'), /too large/);
  await assert.rejects(transport(async () => new Response('', { status: 503 }), false, undefined, timers)('manifest.json'));
  assert.equal(timers.live.size, 0);
});
