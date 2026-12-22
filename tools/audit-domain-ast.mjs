#!/usr/bin/env node
// Domain audit: parse TypeScript and fail closed on platform access or unknown imports.
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const forbidden = new Set(['window', 'document', 'navigator', 'globalThis', 'self', 'indexedDB',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Request', 'Response', 'Headers', 'caches',
  'localStorage', 'sessionStorage', 'Worker', 'SharedWorker', 'Svelte', 'HTMLElement', 'Element',
  'Document', 'Window', 'Navigator', 'require', 'eval', 'Function', 'process', 'Deno', 'Bun']);
const badName = (name) => forbidden.has(name) || /^IDB[A-Z]/.test(name);
const inside = (path, base) => path === base || path.startsWith(base + '/');

export function inspectDomain(path, text) {
  const findings = new Set();
  const kind = /\.[cm]?jsx?$/i.test(path) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  if (file.parseDiagnostics.length) findings.add('unparseable domain source');
  function checkModule(specifier) {
    if (!specifier || !ts.isStringLiteral(specifier) || !specifier.text.startsWith('.')) {
      findings.add('domain import boundary'); return;
    }
    const destination = resolve('/', dirname(path), specifier.text).split(sep).join('/');
    if (!inside(destination, '/src/domain') && !inside(destination, '/src/models')) findings.add('domain import boundary');
  }
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) checkModule(node.moduleSpecifier);
    if (ts.isImportEqualsDeclaration(node) || ts.isImportTypeNode(node)) findings.add('dynamic domain import');
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isElementAccessExpression(node.expression))) findings.add('dynamic domain call or import');
    if (node.kind === ts.SyntaxKind.ThisKeyword) findings.add('dynamic domain access');
    if (ts.isIdentifier(node) && badName(node.text)) findings.add('forbidden domain global');
    if (ts.isStringLiteralLike(node) && (badName(node.text) || node.text === 'constructor' || node.text === 'prototype')) findings.add('dynamic domain access');
    if (ts.isPropertyAccessExpression(node) && ['constructor', 'prototype', 'normalize'].includes(node.name.text)) findings.add('forbidden domain property');
    if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) && ['constructor', 'prototype', 'normalize'].includes(node.argumentExpression.text)) findings.add('forbidden domain property');
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...findings];
}
function collect(root, dir, rootCall = false) {
  let stat;
  try { stat = lstatSync(dir); }
  catch (error) { if (rootCall && error.code === 'ENOENT') return []; throw error; }
  if (stat.isSymbolicLink()) throw new Error('Domain symlink cannot be audited');
  if (!stat.isDirectory()) return [dir];
  return readdirSync(dir).flatMap((entry) => collect(root, join(dir, entry)));
}
export function scanDomain(root) {
  return collect(root, join(root, 'src/domain'), true).flatMap((path) => {
    const name = relative(root, path).split(sep).join('/');
    if (!/\.(?:[cm]?[jt]s)$/i.test(name)) return [{ path: name, rule: 'unsupported domain file' }];
    return inspectDomain(name, readFileSync(path, 'utf8')).map((rule) => ({ path: name, rule }));
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
    const findings = scanDomain(root);
    for (const finding of findings) console.error(`FAIL: ${finding.path} — ${finding.rule}`);
    console.log(`Domain AST audit: ${findings.length} finding(s).`);
    process.exitCode = findings.length ? 1 : 0;
  } catch (error) { console.error(`Domain AST audit failed: ${error.message}`); process.exitCode = 1; }
}
