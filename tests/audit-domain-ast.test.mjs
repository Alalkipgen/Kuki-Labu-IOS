import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectDomain, scanDomain } from '../tools/audit-domain-ast.mjs';
const has = (code, rule) => assert.ok(inspectDomain('src/domain/a.ts', code).includes(rule));

test('domain AST audit accepts local pure imports and rejects external layers', () => {
  assert.deepEqual(inspectDomain('src/domain/a.ts', "import{x}from'./x.ts'; export const y = x;"), []);
  has("import{x}from'../data/x.ts'", 'domain import boundary');
  has(String.raw`import{x}from'\u002e\u002e/data/x.ts'`, 'domain import boundary');
  has("export{x}from'svelte'", 'domain import boundary');
  has("import('../data/x.ts')", 'dynamic domain call or import');
  has("import x = require('../data/x')", 'dynamic domain import');
});
test('domain AST audit rejects DOM, indirect access and Unicode decomposition', () => {
  has('const x = globalThis.location', 'forbidden domain global');
  has("const x = window['fetch']", 'forbidden domain global');
  has("const x = obj['constructor']", 'dynamic domain access');
  has('const x = obj[method]()', 'dynamic domain call or import');
  has("value.normalize('NFD')", 'forbidden domain property');
  has('const x = this', 'dynamic domain access');
});
test('domain AST audit rejects syntactically invalid source', () => {
  has('export function broken( {', 'unparseable domain source');
});

test('domain AST audit fails closed on dangling symlinks', () => {
  const root = mkdtempSync(join(tmpdir(), 'domain-audit-'));
  try {
    mkdirSync(join(root, 'src/domain'), { recursive: true });
    symlinkSync(join(root, 'missing'), join(root, 'src/domain/link.ts'));
    assert.throws(() => scanDomain(root), /symlink/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
