#!/usr/bin/env node
// UI strings (docs/DESIGN.md §11): every word a reader sees or hears in src/ui/ comes from
// src/strings.gen.ts. Fails closed on text it cannot parse. Findings never quote the text.
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'svelte/compiler';
import ts from 'typescript';

const LETTER = /\p{L}/u;
// Two words in a row read as a sentence, not as a CSS value, key or id.
const WORDS = /(?<![\p{L}\p{N}_.#:/-])\p{L}{2,}[ \u00a0]+\p{L}{2,}(?![\p{L}\p{N}_:/(-])/u;
const TEXT_ATTRIBUTES = new Set(['alt', 'aria-description', 'aria-label', 'aria-placeholder',
  'aria-roledescription', 'aria-valuetext', 'caption', 'description', 'heading', 'hint', 'label',
  'message', 'placeholder', 'subtitle', 'text', 'title']);
// Attributes whose value is markup or geometry, never words.
const CODE_ATTRIBUTES = /^(?:class|style|d|viewbox|points|transform|accept|rel|autocomplete|sizes|media|data-.*)$/i;
const TEXT_NAME = /^(?:label|title|text|message|heading|placeholder|alt|hint|caption|subtitle|description|textContent|innerText)$|(?:Label|Title|Text|Message|Heading|Placeholder|Hint|Caption|Subtitle)$/;

// The strings an expression can put on screen; comparisons and lookup keys are left out.
function shown(node, visit) {
  if (!node) return;
  switch (node.type) {
    case 'Literal': if (typeof node.value === 'string') visit(node.value, node); break;
    case 'TemplateLiteral':
      for (const quasi of node.quasis) visit(quasi.value.cooked ?? quasi.value.raw, quasi);
      for (const part of node.expressions) shown(part, visit);
      break;
    case 'ConditionalExpression': shown(node.consequent, visit); shown(node.alternate, visit); break;
    case 'LogicalExpression': shown(node.left, visit); shown(node.right, visit); break;
    case 'BinaryExpression': if (node.operator === '+') { shown(node.left, visit); shown(node.right, visit); } break;
    case 'CallExpression':
      if (node.callee.type === 'MemberExpression') shown(node.callee.object, visit);
      for (const argument of node.arguments) shown(argument, visit);
      break;
    case 'MemberExpression':
      if (['ArrayExpression', 'ObjectExpression', 'Literal'].includes(node.object.type)) shown(node.object, visit);
      break;
    case 'ArrayExpression': for (const element of node.elements) shown(element, visit); break;
    case 'ObjectExpression': for (const property of node.properties) shown(property.value ?? property.argument, visit); break;
    case 'ArrowFunctionExpression': if (node.body.type !== 'BlockStatement') shown(node.body, visit); break;
    case 'SequenceExpression': shown(node.expressions.at(-1), visit); break;
    default: shown(node.expression ?? node.argument ?? node.right, visit);
  }
}

// Every string literal in an expression tree, whatever it is used for.
function literals(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const child of node) literals(child, visit); return; }
  if (node.type === 'Literal' && typeof node.value === 'string') visit(node.value, node);
  if (node.type === 'TemplateElement') visit(node.value.cooked ?? node.value.raw, node);
  if (node.type?.startsWith('TS') && !node.expression) return;
  for (const [key, child] of Object.entries(node)) {
    if (key !== 'parent' && key !== 'metadata' && key !== 'loc') literals(child, visit);
  }
}

function markup(fragment, report) {
  const words = (rule) => (value, node) => { if (WORDS.test(value)) report(rule, node.start); };
  const letters = (rule) => (value, node) => { if (LETTER.test(value)) report(rule, node.start); };

  function attribute(attr, element) {
    const name = attr.name.toLowerCase();
    if (CODE_ATTRIBUTES.test(name)) return;
    const component = element.type !== 'RegularElement';
    const inputValue = name === 'value' && element.name === 'input' &&
      element.attributes.some((other) => other.name === 'type' &&
        /^(?:button|submit|reset)$/i.test(other.value?.[0]?.data ?? ''));
    const textual = TEXT_ATTRIBUTES.has(name) || inputValue;
    const parts = attr.value === true ? [] : [attr.value].flat();
    for (const part of parts) {
      if (part.type === 'Text') {
        if (textual ? LETTER.test(part.data) : component && WORDS.test(part.data)) {
          report('text in an attribute', part.start);
        }
      } else {
        if (textual) shown(part.expression, letters('text in an attribute'));
        literals(part.expression, words('sentence in markup code'));
      }
    }
  }

  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const child of node) walk(child); return; }
    switch (node.type) {
      case 'Text': if (LETTER.test(node.data)) report('text in markup', node.start); return;
      case 'Comment': return;
      case 'ExpressionTag':
        shown(node.expression, letters('text in markup'));
        literals(node.expression, words('sentence in markup code'));
        return;
      case 'RenderTag':
        literals(node.expression, letters('text passed to a snippet'));
        return;
      default:
        break;
    }
    if (node.attributes) {
      for (const attr of node.attributes) {
        if (attr.type === 'Attribute') attribute(attr, node);
        else if (attr.type !== 'ClassDirective' && attr.type !== 'StyleDirective') {
          literals(attr.expression, words('sentence in markup code'));
        }
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (['attributes', 'parent', 'metadata', 'loc'].includes(key) || !child || typeof child !== 'object') continue;
      if (Array.isArray(child) || child.type === 'Fragment' || key === 'fragment' || key === 'nodes') walk(child);
      else literals(child, words('sentence in markup code'));
    }
  }
  walk(fragment);
}

const tsStrings = (node) => {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [[node.text, node]];
  if (ts.isTemplateExpression(node)) {
    return [[node.head.text, node], ...node.templateSpans.flatMap((span) =>
      [[span.literal.text, span], ...tsStrings(span.expression)])];
  }
  if (ts.isConditionalExpression(node)) return [...tsStrings(node.whenTrue), ...tsStrings(node.whenFalse)];
  if (ts.isBinaryExpression(node)) return [...tsStrings(node.left), ...tsStrings(node.right)];
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(tsStrings);
  if (ts.isCallExpression(node)) return node.arguments.flatMap(tsStrings);
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) ||
      ts.isSatisfiesExpression(node)) return tsStrings(node.expression);
  return [];
};

function script(code, offset, report) {
  const source = ts.createSourceFile('ui.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  if (source.parseDiagnostics.length) { report('unparseable script', offset); return; }
  const named = (name, value) => {
    const text = name && (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) ? name.text
      : name && ts.isPropertyAccessExpression(name) ? name.name.text : '';
    if (!TEXT_NAME.test(text) && !TEXT_ATTRIBUTES.has(text)) return;
    for (const [string, node] of tsStrings(value)) {
      if (LETTER.test(string)) report('hardcoded value of a text name', offset + node.getStart());
    }
  };
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (WORDS.test(node.text)) report('sentence in script', offset + node.getStart());
    }
    if (ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node) ||
        ts.isParameter(node) || ts.isBindingElement(node)) named(node.name, node.initializer);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) named(node.left, node.right);
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'setAttribute' && node.arguments.length === 2) {
      named(node.arguments[0], node.arguments[1]);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

// Generated content is visible text too. CSS escapes such as \201C are characters, not words.
function styles(css, offset, report) {
  for (const match of css.replace(/\/\*[\s\S]*?\*\//g, (comment) => ' '.repeat(comment.length))
    .matchAll(/(?<![\w-])content\s*:\s*([^;}]+)/g)) {
    for (const quoted of match[1].matchAll(/(["'])((?:\\.|(?!\1).)*)\1/g)) {
      if (LETTER.test(quoted[2].replace(/\\[0-9a-f]{1,6} ?/gi, ''))) report('text in CSS content', offset + match.index);
    }
  }
}

export function inspectStrings(path, text) {
  const findings = new Map();
  const report = (rule, at = 0) => {
    const line = text.slice(0, at).split('\n').length;
    findings.set(`${line}:${rule}`, { line, rule });
  };
  if (/\.svelte$/i.test(path)) {
    let tree;
    try { tree = parse(text, { modern: true }); } catch { return [{ line: 1, rule: 'unparseable Svelte' }]; }
    for (const block of [tree.module, tree.instance]) {
      if (block) script(text.slice(block.content.start, block.content.end), block.content.start, report);
    }
    markup(tree.fragment, report);
    if (tree.css) styles(tree.css.content.styles, tree.css.content.start, report);
  } else if (/\.css$/i.test(path)) styles(text, 0, report);
  else script(text, 0, report);
  return [...findings.values()].sort((a, b) => a.line - b.line);
}

function collect(dir, rootCall = false) {
  let stat;
  try { stat = lstatSync(dir); } catch (error) { if (rootCall && error.code === 'ENOENT') return []; throw error; }
  if (stat.isSymbolicLink()) throw new Error('UI symlink cannot be audited');
  if (!stat.isDirectory()) return [dir];
  return readdirSync(dir).flatMap((name) => collect(join(dir, name)));
}

export function scanUiStrings(root) {
  return collect(join(root, 'src/ui'), true)
    .filter((file) => /\.(?:svelte|[cm]?[jt]sx?|css)$/i.test(file))
    .flatMap((file) => {
      const path = relative(root, file).split(sep).join('/');
      return inspectStrings(path, readFileSync(file, 'utf8')).map((finding) => ({ path, ...finding }));
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const findings = scanUiStrings(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
    for (const { path, line, rule } of findings) console.error(`FAIL: ${path}:${line} — ${rule}`);
    console.log(`UI strings audit: ${findings.length} finding(s).`);
    process.exitCode = findings.length ? 1 : 0;
  } catch (error) { console.error(`UI strings audit failed: ${error.message.split('\n')[0]}`); process.exitCode = 1; }
}
