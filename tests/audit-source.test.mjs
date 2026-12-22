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
