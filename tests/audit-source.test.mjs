import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectSource } from '../tools/audit-source.mjs';
const has = (path, text, expected) => assert.ok(inspectSource(path, text).includes(expected));

test('source audit catches unsafe rendering and decomposition', () => {
  has('src/ui/Reader.svelte', '{@html value}', 'unsafe HTML');
  has('src/ui/a.ts', 'node.innerHTML = value', 'unsafe HTML');
  has('src/domain/a.ts', "text.normalize('NFD')", 'domain Unicode decomposition');
});
test('source audit catches domain and UI layer boundary violations', () => {
  has('src/domain/a.ts', "import { x } from '../data/x.ts'", 'domain import boundary');
  has('src/domain/a.ts', "import x from 'svelte'", 'domain import boundary');
  has('src/domain/a.ts', 'window.location', 'domain globals');
  has('src/domain/a.ts', 'globalThis.location', 'domain globals');
  has('src/ui/a.ts', "import { x } from '../platform/x.ts'", 'UI import boundary');
  has('src/ui/a.ts', "import{x}from'../data'", 'UI import boundary');
  has('src/domain/a.ts', "import{x}from'../data'", 'domain import boundary');
  has('src/domain/a.ts', "import('../data/x.ts')", 'dynamic code or imports');
  has('src/domain/a.ts', "require('../data/x.ts')", 'dynamic code or imports');
  has('src/ui/a.ts', "import{x}from'@/data'", 'UI import boundary');
  assert.deepEqual(inspectSource('src/domain/a.ts', "import { x } from './x.ts'; export const y = x;"), []);
});
test('source audit catches premature networking and user-agent parsing', () => {
  has('src/ui/a.ts', "fetch('/pack')", 'network not yet permitted');
  has('src/data/hymnUpdates.ts', 'new WebSocket(url)', 'network not yet permitted');
  has('src/platform/a.ts', 'navigator.userAgent', 'user-agent detection');
});
test('source audit requires issue-linked TODO and rejects FIXME or stubs', () => {
  has('src/domain/a.ts', '// TODO investigate', 'unlinked TODO');
  has('src/domain/a.ts', '// FIXME investigate', 'unresolved marker');
  has('src/domain/a.ts', '// stub', 'unresolved marker');
  assert.deepEqual(inspectSource('src/domain/a.ts', '// TODO https://github.com/a/b/issues/12'), []);
});

test('source audit distinguishes a string literal from an executable import', () => {
  assert.deepEqual(inspectSource('src/strings.gen.ts', `export const x = "import(hello)";`), []);
  has('src/state/a.ts', `const x = import('../data/a')`, 'dynamic code or imports');
  has('src/state/a.ts', `const x = obj.require('x')`, 'dynamic code or imports');
});
test('fetch and user-agent use are allowed only in their audited files', () => {
  const has = (path, text) => inspectSource(path, text);
  assert.deepEqual(has('src/sw.ts', "self.addEventListener('fetch', (e) => fetch(e.request)); new Request('/x')"), []);
  assert.deepEqual(has('src/platform/env.ts', 'const ua = navigator.userAgent;'), []);
  for (const path of ['src/platform/other.ts', 'src/data/sw.ts', 'src/sw.js']) {
    assert.ok(has(path, "fetch('/x')").includes('network not yet permitted'), path);
  }
  for (const text of ['new XMLHttpRequest()', 'navigator.sendBeacon(a)', 'importScripts(a)', "fetch('https://example.org')"]) {
    assert.ok(has('src/sw.ts', text).includes('network not yet permitted'), text);
  }
  assert.ok(has('src/platform/persist.ts', 'navigator.userAgent').includes('user-agent detection'));
  assert.ok(has('src/platform/env.ts', 'navigator.userAgentData').includes('user-agent detection'));
  assert.ok(has('src/domain/env.ts', 'navigator.userAgent').includes('domain globals'));
});

test('only the exact reviewed About links are allowed as literal anchors in the designated screen', () => {
  const path = 'src/ui/screens/About.svelte';
  const repo = 'https://github.com/Alalkipgen/Kuki-Labu';
  const privacy = 'https://alalkipgen.github.io/Kuki-Labu/privacy.html';
  const anchor = (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">Link</a>`;
  assert.deepEqual(inspectSource(path, `${anchor(repo)}${anchor(privacy)}`), []);
  for (const url of [`${repo}/other`, `${repo}.example`, 'http://github.com/Alalkipgen/Kuki-Labu',
    'wss://github.com/Alalkipgen/Kuki-Labu', 'https://alalkipgen.github.io/Kuki-Labu/elsewhere']) {
    has(path, anchor(url), 'network not yet permitted');
  }
  has('src/ui/screens/Other.svelte', anchor(repo), 'network not yet permitted');
  has(path, `<img src="${repo}" />`, 'network not yet permitted');
  has(path, `<script>const x = '${repo}';</script>`, 'network not yet permitted');
  has(path, `<a href={'${repo}'}>Link</a>`, 'network not yet permitted');
  has(path, `<a href="${repo}" {...props}>Link</a>`, 'network not yet permitted');
  has(path, `${anchor(repo)}<script>fetch('/pack')</script>`, 'network not yet permitted');
  has(path, `${anchor(privacy)}<script>new WebSocket('/')</script>`, 'network not yet permitted');
});


test('hymn network transport is permitted only as the exact reviewed source', async () => {
  const { HYMN_NETWORK_SOURCE } = await import('../tools/hymn-network-contract.mjs');
  const path = 'src/data/hymnUpdates.ts';
  assert.deepEqual(inspectSource(path, HYMN_NETWORK_SOURCE), []);
  has(path, HYMN_NETWORK_SOURCE + "\nfetch('/other')", 'hymn transport differs from reviewed contract');
  has(path, HYMN_NETWORK_SOURCE.replace("redirect: 'error'", "redirect: 'follow'"), 'hymn transport differs from reviewed contract');
  has('src/data/other.ts', HYMN_NETWORK_SOURCE, 'network not yet permitted');
});

test('font transport is permitted only as the exact reviewed source', async () => {
  const { FONT_FILES_PATH: path, FONT_NETWORK_SOURCE } = await import('../tools/font-network-contract.mjs');
  assert.deepEqual(inspectSource(path, FONT_NETWORK_SOURCE), []);
  has(path, FONT_NETWORK_SOURCE + "\nfetch('/other')", 'font transport differs from reviewed contract');
  has(path, FONT_NETWORK_SOURCE.replace("credentials: 'omit'", "credentials: 'include'"), 'font transport differs from reviewed contract');
  has('src/data/fonts.ts', "fetch('/fonts/x.woff2')", 'network not yet permitted');
});
