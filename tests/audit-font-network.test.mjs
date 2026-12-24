import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { FONT_NETWORK_SOURCE } from '../tools/font-network-contract.mjs';

function transport(fetch, stored = new Map()) {
  const js = ts.transpileModule(FONT_NETWORK_SOURCE, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const opened = [], exports = {};
  const caches = { open: async (name) => { opened.push(name); return {
    match: async (key) => stored.get(key)?.clone(),
    put: async (key, response) => { stored.set(key, response); },
  }; } };
  vm.runInNewContext(js, { exports, fetch, caches, Response, Uint8Array, String, Math, Error });
  return { read: exports.readFontFile, opened, stored };
}
const font = () => new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1]));

test('reviewed font transport fetches a same-origin font once, then reads its own cache', async () => {
  const calls = [];
  const { read, opened, stored } = transport(async (path, options) => { calls.push([path, { ...options }]); return font(); });
  assert.equal((await read('dm_sans_semibold.woff2')).byteLength, 5);
  assert.equal((await read('dm_sans_semibold.woff2')).byteLength, 5);
  assert.deepEqual(calls, [['/fonts/dm_sans_semibold.woff2', { method: 'GET', mode: 'same-origin', credentials: 'omit', redirect: 'error' }]]);
  assert.deepEqual([...new Set(opened)], ['fonts-v1']);
  assert.deepEqual([...stored.keys()], ['/fonts/dm_sans_semibold.woff2']);
});

test('reviewed font transport rejects other names, failures and non-font bytes without caching', async () => {
  let calls = 0;
  const named = transport(async () => { calls++; return font(); });
  for (const name of ['../pack/x.woff2', '//example.org/a_bold.woff2', 'https://example.org/a_bold.woff2', 'lora_bold.woff2?x',
    'lora_bold.woff2\n', 'lora_black.woff2', 'Lora_bold.woff2', 'manifest.json', null]) await assert.rejects(named.read(name));
  assert.equal(calls, 0);
  for (const response of [new Response('', { status: 404 }), new Response('<!doctype html>'), new Response(''),
    new Response(new Uint8Array(1048577))]) {
    const bad = transport(async () => response);
    await assert.rejects(bad.read('lora_bold.woff2'));
    assert.equal(bad.stored.size, 0);
  }
});
