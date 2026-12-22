#!/usr/bin/env node
// UI boundaries: parse TS/JS and Svelte; forbid direct data/platform access and dynamic imports.
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'svelte/compiler';
import ts from 'typescript';

const inside = (path, base) => path === base || path.startsWith(base + '/');
export function inspectUi(path, text) {
  const findings = new Set();
  const checkModule = (name) => {
    if (typeof name !== 'string' || name.includes('\\')) { findings.add('UI import boundary'); return; }
    if (!name.startsWith('.')) {
      if (!/^svelte(?:\/|$)/.test(name) || name.split('/').some((part) => part === '.' || part === '..')) findings.add('UI import boundary');
      return;
    }
    const dest = resolve('/', dirname(path), name).split(sep).join('/');
    if (!inside(dest, '/src') || inside(dest, '/src/data') || inside(dest, '/src/platform')) findings.add('UI import boundary');
  };
  function inspectScript(code, kind) {
    const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, kind);
    if (source.parseDiagnostics.length || source.referencedFiles.length || source.typeReferenceDirectives.length) findings.add('unparseable or referenced UI script');
    function visit(node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
        checkModule(ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : null);
      }
      if (ts.isImportEqualsDeclaration(node) || ts.isImportTypeNode(node) || ts.isMetaProperty(node)) findings.add('dynamic UI import');
      if (ts.isIdentifier(node) && ['require', 'eval', 'Function'].includes(node.text)) findings.add('dynamic UI code or import');
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const expr = node.expression;
        const name = ts.isIdentifier(expr) ? expr.text : ts.isPropertyAccessExpression(expr) ? expr.name.text : '';
        if (expr.kind === ts.SyntaxKind.ImportKeyword || ['require', 'eval', 'Function'].includes(name) || ts.isElementAccessExpression(expr)) findings.add('dynamic UI code or import');
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  if (/\.svelte$/i.test(path)) {
    let tree;
    try { tree = parse(text, { modern: true }); } catch { return ['unparseable Svelte']; }
    for (const script of [tree.instance, tree.module]) {
      if (!script) continue;
      if (script.attributes?.some((attribute) => attribute.name === 'src')) findings.add('external Svelte script');
      const lang = script.attributes?.find((attribute) => attribute.name === 'lang');
      const language = lang?.value?.[0]?.data;
      if (lang && language !== 'ts' && language !== 'js') findings.add('unsupported Svelte script language');
      inspectScript(text.slice(script.content.start, script.content.end), language === 'ts' ? ts.ScriptKind.TS : ts.ScriptKind.JS);
    }
    const visitMarkup = (value) => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) { for (const child of value) visitMarkup(child); return; }
      if (value.type === 'ImportExpression' || value.type === 'MetaProperty') findings.add('dynamic UI code or import');
      if (value.type === 'Identifier' && ['require', 'eval', 'Function'].includes(value.name)) findings.add('dynamic UI code or import');
      if (value.type === 'CallExpression' || value.type === 'NewExpression') {
        const callee = value.callee;
        if (callee?.type === 'Identifier' && ['require', 'eval', 'Function'].includes(callee.name)) findings.add('dynamic UI code or import');
        if (callee?.type === 'MemberExpression' && (callee.computed || ['require', 'eval', 'Function'].includes(callee.property?.name))) findings.add('dynamic UI code or import');
      }
      for (const [key, child] of Object.entries(value)) if (key !== 'parent' && key !== 'metadata') visitMarkup(child);
    };
    visitMarkup(tree.fragment);
  } else {
    const kind = /\.tsx$/i.test(path) ? ts.ScriptKind.TSX : /\.jsx$/i.test(path) ? ts.ScriptKind.JSX : /\.[cm]?js$/i.test(path) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
    inspectScript(text, kind);
  }
  return [...findings];
}
function collect(dir, rootCall = false) {
  let stat;
  try { stat = lstatSync(dir); } catch (error) { if (rootCall && error.code === 'ENOENT') return []; throw error; }
  if (stat.isSymbolicLink()) throw new Error('UI symlink cannot be audited');
  if (!stat.isDirectory()) return [dir];
  return readdirSync(dir).flatMap((name) => collect(join(dir, name)));
}
export function scanUi(root) {
  return collect(join(root, 'src/ui'), true).flatMap((file) => {
    const path = relative(root, file).split(sep).join('/');
    if (!/\.(?:[cm]?[jt]sx?|svelte)$/i.test(path)) return [{ path, rule: 'unsupported UI file' }];
    return inspectUi(path, readFileSync(file, 'utf8')).map((rule) => ({ path, rule }));
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
    const issues = scanUi(root);
    for (const issue of issues) console.error(`FAIL: ${issue.path} — ${issue.rule}`);
    console.log(`UI AST audit: ${issues.length} finding(s).`);
    process.exitCode = issues.length ? 1 : 0;
  } catch (error) { console.error(`UI audit failed: ${error.message}`); process.exitCode = 1; }
}
