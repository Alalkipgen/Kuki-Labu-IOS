import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { inspectUi, scanUi } from '../tools/audit-ui-ast.mjs';
const has = (path, text, rule) => assert.ok(inspectUi(path, text).includes(rule), `${path}: ${rule}`);

test('UI AST guard rejects direct data and platform imports and aliases', () => {
  for (const text of ["import{x}from'../data/x'", "export{x}from'../platform/x'", "import type {X} from '@/data/x'", "import x from '../../outside'"]) has('src/ui/a.ts', text, 'UI import boundary');
  has('src/ui/a.ts', "import x from 'svelte/../../data/x'", 'UI import boundary');
  assert.deepEqual(inspectUi('src/ui/a.ts', "import{x}from'../state/x'; import {tick} from 'svelte';"), []);
  assert.deepEqual(inspectUi('src/ui/a.jsx', "import {x} from '../state/x'; const el = <p>{x}</p>;"), []);
});
test('UI AST guard parses Svelte module and instance scripts', () => {
  has('src/ui/A.svelte', '<script lang="ts">import type {X} from "../data/x";</script>', 'UI import boundary');
  has('src/ui/A.svelte', '<script context="module">export {x} from "../platform/x";</script>', 'UI import boundary');
  assert.deepEqual(inspectUi('src/ui/A.svelte', '<script lang="ts">import {x} from "../state/x"; let v: string = x;</script><p>{v}</p>'), []);
});
test('UI AST guard rejects dynamic code in scripts and markup', () => {
  has('src/ui/a.ts', "import('../data/x')", 'dynamic UI code or import');
  has('src/ui/a.ts', "require('../data/x')", 'dynamic UI code or import');
  has('src/ui/A.svelte', '<p>{import("../data/x")}</p>', 'dynamic UI code or import');
  has('src/ui/a.ts', 'new Function("return 1")', 'dynamic UI code or import');
  has('src/ui/a.ts', 'const x = obj[key]()', 'dynamic UI code or import');
  has('src/ui/a.ts', "import.meta.glob('../data/*')", 'dynamic UI import');
  has('src/ui/a.ts', "require.resolve('../data/x')", 'dynamic UI code or import');
});
test('UI AST guard fails closed on invalid source and symlinks', () => {
  has('src/ui/A.svelte', '<script>let x = ;</script>', 'unparseable Svelte');
  has('src/ui/a.ts', 'const = ;', 'unparseable or referenced UI script');
  const root = mkdtempSync(join(tmpdir(), 'ui-audit-'));
  try { mkdirSync(join(root, 'src/ui'), { recursive: true }); symlinkSync('missing', join(root, 'src/ui/link.ts')); assert.throws(() => scanUi(root)); }
  finally { rmSync(root, { recursive: true, force: true }); }
});
