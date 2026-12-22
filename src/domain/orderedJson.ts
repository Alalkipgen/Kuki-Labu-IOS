import { parseKotlinJson, type KotlinJson } from './kotlinJson.ts';

/** Ordered JSON values retain numeric lexemes and object insertion order. */
export type OrderedJson =
  | { kind: 'object'; entries: Map<string, OrderedJson> }
  | { kind: 'array'; items: OrderedJson[] }
  | { kind: 'string'; value: string }
  | { kind: 'number'; raw: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'null' };

/** Parse strict JSON with the shared Kotlin lexer while retaining numeric lexemes. */
export function parseOrderedJson(text: string): OrderedJson {
  // JSON.parse enforces the strict grammar; its number-coerced result is discarded.
  JSON.parse(text);
  const source = parseKotlinJson(text);
  function scalar(node: KotlinJson): OrderedJson {
    if (node.kind === 'object') return { kind: 'object', entries: new Map() };
    if (node.kind === 'array') return { kind: 'array', items: [] };
    if (node.quoted) return { kind: 'string', value: node.text };
    if (node.raw === 'null') return { kind: 'null' };
    if (node.raw === 'true' || node.raw === 'false') return { kind: 'boolean', value: node.raw === 'true' };
    return { kind: 'number', raw: node.raw };
  }
  const root = scalar(source);
  const pending: { source: KotlinJson; target: OrderedJson }[] = [{ source, target: root }];
  while (pending.length) {
    const { source: current, target } = pending.pop()!;
    if (current.kind === 'object' && target.kind === 'object') {
      for (const [key, child] of current.entries) {
        const converted = scalar(child);
        target.entries.set(key, converted);
        pending.push({ source: child, target: converted });
      }
    } else if (current.kind === 'array' && target.kind === 'array') {
      for (const child of current.items) {
        const converted = scalar(child);
        target.items.push(converted);
        pending.push({ source: child, target: converted });
      }
    }
  }
  return root;
}

/** Serialize the tree without converting numeric lexemes to JavaScript numbers. */
export function stringifyOrderedJson(root: OrderedJson): string {
  type Task = { kind: 'text'; text: string } | { kind: 'node'; node: OrderedJson };
  const tasks: Task[] = [{ kind: 'node', node: root }];
  const parts: string[] = [];
  const text = (value: string) => tasks.push({ kind: 'text', text: value });
  while (tasks.length) {
    const task = tasks.pop()!;
    if (task.kind === 'text') { parts.push(task.text); continue; }
    const node = task.node;
    switch (node.kind) {
      case 'null': parts.push('null'); break;
      case 'boolean': parts.push(node.value ? 'true' : 'false'); break;
      case 'number':
        if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(node.raw)) throw new TypeError('Invalid JSON number');
        parts.push(node.raw); break;
      case 'string': parts.push(JSON.stringify(node.value)); break;
      case 'array':
        text(']');
        for (let i = node.items.length - 1; i >= 0; i--) {
          tasks.push({ kind: 'node', node: node.items[i] });
          if (i > 0) text(',');
        }
        text('['); break;
      case 'object': {
        const entries = [...node.entries];
        text('}');
        for (let i = entries.length - 1; i >= 0; i--) {
          tasks.push({ kind: 'node', node: entries[i][1] }); text(':'); text(JSON.stringify(entries[i][0]));
          if (i > 0) text(',');
        }
        text('{'); break;
      }
    }
  }
  return parts.join('');
}

/** Format an ordered tree with the four-space layout used by Android's JSON encoder. */
export function prettyOrderedJson(root: OrderedJson): string {
  type Task = { kind: 'text'; value: string } | { kind: 'node'; node: OrderedJson; depth: number };
  const tasks: Task[] = [{ kind: 'node', node: root, depth: 0 }];
  const parts: string[] = [];
  const text = (value: string) => tasks.push({ kind: 'text', value });
  while (tasks.length) {
    const task = tasks.pop()!;
    if (task.kind === 'text') { parts.push(task.value); continue; }
    const { node, depth } = task;
    if (node.kind !== 'array' && node.kind !== 'object') {
      parts.push(stringifyOrderedJson(node)); continue;
    }
    const entries: [string | null, OrderedJson][] = node.kind === 'object'
      ? [...node.entries] : node.items.map((item) => [null, item]);
    const open = node.kind === 'object' ? '{' : '[';
    const close = node.kind === 'object' ? '}' : ']';
    if (!entries.length) { parts.push(open + close); continue; }
    text(`\n${'    '.repeat(depth)}${close}`);
    for (let i = entries.length - 1; i >= 0; i--) {
      if (i < entries.length - 1) text(',\n');
      tasks.push({ kind: 'node', node: entries[i][1], depth: depth + 1 });
      text(`${'    '.repeat(depth + 1)}${entries[i][0] === null ? '' : `${JSON.stringify(entries[i][0])}: `}`);
    }
    text(`${open}\n`);
  }
  return parts.join('');
}
