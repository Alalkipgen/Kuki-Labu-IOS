#!/usr/bin/env node
// Source audit: conservative lexical checks; network and user-agent use only in audited files.
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { parse as parseSvelte } from 'svelte/compiler';
import { FONT_FILES_PATH, FONT_NETWORK_SOURCE } from './font-network-contract.mjs';
import { HYMN_NETWORK_SOURCE } from './hymn-network-contract.mjs';

const sourceExtensions = /\.(?:[cm]?[jt]sx?|svelte)$/i;
const domainGlobals = /\b(?:window|document|navigator|globalThis|indexedDB|fetch|XMLHttpRequest|WebSocket|EventSource|Svelte|localStorage|sessionStorage|eval|Function)\b/;
// Only these files may call fetch or build a Request; other network APIs and absolute URLs are
// forbidden everywhere. tools/sw-contract.mjs checks what the worker does with them.
export const networkFiles = Object.freeze(['src/sw.ts', 'src/data/hymnUpdates.ts', FONT_FILES_PATH]);
// The one module that may read the user agent, to tell Safari from in-app browsers.
export const userAgentFiles = Object.freeze(['src/platform/env.ts']);
const fetching = /\bfetch\b|\bnew\s+Request\s*\(/;
const network = /\b(?:XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|importScripts)\b/;
const dynamicImport = /\b(?:import\s*\(|require\s*\(|eval\s*\(|new\s+Function\s*\()/;
const importFrom = /\b(?:import\s*(?:type\s*)?(?:[^;'"]*?\bfrom\s*)?|export\s*(?:type\s*)?(?:\*|\{[^}]*\})\s*from\s*)['"]([^'"]+)['"]/gs;

function hasDynamicCode(path, text) {
  if (/\.svelte$/i.test(path)) return dynamicImport.test(text);
  const kind = /\.[cm]?jsx?$/i.test(path) ? ts.ScriptKind.JS : /\.tsx$/i.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  if (source.parseDiagnostics.length) return true;
  let found = false;
  function visit(node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const expression = node.expression;
      const name = ts.isIdentifier(expression) ? expression.text : ts.isPropertyAccessExpression(expression) ? expression.name.text : '';
      if (expression.kind === ts.SyntaxKind.ImportKeyword || ['require', 'eval', 'Function'].includes(name)) found = true;
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return found;
}

// Only literal href attributes on anchors in the About screen may contain these exact URLs.
// All network APIs remain governed by the unchanged checks below.
export const aboutLinks = Object.freeze([
  'https://github.com/Alalkipgen/Kuki-Labu',
  'https://alalkipgen.github.io/Kuki-Labu/privacy.html',
]);
function withoutApprovedAboutLinks(path, text) {
  if (path !== 'src/ui/screens/About.svelte') return text;
  let root;
  try { root = parseSvelte(text, { modern: true }); } catch { return text; }
  const ranges = [];
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (node.type === 'RegularElement' && node.name === 'a' && Array.isArray(node.attributes)) {
      const hrefs = node.attributes.filter((attr) => attr.type === 'Attribute' && attr.name === 'href');
      if (hrefs.length === 1 && !node.attributes.some((attr) => attr.type === 'SpreadAttribute')) {
        const href = hrefs[0], value = href.value;
        if (Array.isArray(value) && value.length === 1 && value[0].type === 'Text' && value[0].raw === value[0].data && aboutLinks.includes(value[0].data)) {
          ranges.push([href.start, href.end]);
        }
      }
    }
    for (const value of Object.values(node)) if (value && typeof value === 'object') visit(value);
  }
  visit(root.fragment);
  for (const [start, end] of ranges.sort((a, b) => b[0] - a[0])) text = text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);
  return text;
}

export function inspectSource(path, text) {
  const issues = [];
  const add = (rule) => { if (!issues.includes(rule)) issues.push(rule); };
  const domain = path.startsWith('src/domain/');
  const ui = path.startsWith('src/ui/');
  if (/\{@html\b|\binnerHTML\b/.test(text)) add('unsafe HTML');
  if (domain && /NFD/.test(text)) add('domain Unicode decomposition');
  if (domain && domainGlobals.test(text)) add('domain globals');
  if (path === 'src/data/hymnUpdates.ts' && text !== HYMN_NETWORK_SOURCE) add('hymn transport differs from reviewed contract');
  if (path === FONT_FILES_PATH && text !== FONT_NETWORK_SOURCE) add('font transport differs from reviewed contract');
  if (network.test(text) || (!networkFiles.includes(path) && fetching.test(text)) ||
      /["'`]\s*(?:https?:|wss?:)\/\//i.test(withoutApprovedAboutLinks(path, text))) add('network not yet permitted');
  if (/\buserAgentData\b/.test(text) || (!userAgentFiles.includes(path) && /\buserAgent\b/.test(text))) {
    add('user-agent detection');
  }
  if (hasDynamicCode(path, text)) add('dynamic code or imports');
  for (const match of text.matchAll(importFrom)) {
    const specifier = match[1];
    if (domain) {
      if (!specifier.startsWith('.')) { add('domain import boundary'); continue; }
      const dest = resolve('/', dirname(path), specifier);
      if (!(dest.startsWith('/src/domain/') || dest.startsWith('/src/models/'))) add('domain import boundary');
    }
    if (ui) {
      if (specifier.startsWith('.')) {
        const dest = resolve('/', dirname(path), specifier);
        if (['/src/data', '/src/platform'].some((dir) => dest === dir || dest.startsWith(dir + '/'))) add('UI import boundary');
      } else if (!/^svelte(?:\/|$)/.test(specifier)) add('UI import boundary');
    }
  }
  for (const line of text.split(/\r?\n/)) {
    if (/\b(?:FIXME|stub)\b/i.test(line)) add('unresolved marker');
    if (/\bTODO\b/.test(line) && !/https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+/.test(line)) add('unlinked TODO');
  }
  return issues;
}

function filesUnder(dir, root) {
  return readdirSync(dir).flatMap((name) => {
    const path = resolve(dir, name);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new Error(`Source symlink cannot be audited: ${relative(root, path)}`);
    if (stat.isDirectory()) return filesUnder(path, root);
    return sourceExtensions.test(name) ? [path] : [];
  });
}
export function scanSource(root) {
  const src = resolve(root, 'src');
  if (!existsSync(src)) return [];
  if (lstatSync(src).isSymbolicLink()) throw new Error('Source root cannot be a symlink');
  const files = filesUnder(src, root);
  return files.flatMap((path) => inspectSource(relative(root, path).split(sep).join('/'), readFileSync(path, 'utf8')).map((rule) => ({ path: relative(root, path), rule })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
    const issues = scanSource(root);
    for (const issue of issues) console.error(`FAIL: ${issue.path} — ${issue.rule}`);
    console.log(`Source audit: ${issues.length} finding(s). Network calls are confined to audited files.`);
    process.exitCode = issues.length ? 1 : 0;
  } catch (error) { console.error(`Source audit failed: ${error.message}`); process.exitCode = 1; }
}
