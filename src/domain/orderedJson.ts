/** Ordered JSON values retain numeric lexemes and object insertion order. */
export type OrderedJson =
  | { kind: 'object'; entries: Map<string, OrderedJson> }
  | { kind: 'array'; items: OrderedJson[] }
  | { kind: 'string'; value: string }
  | { kind: 'number'; raw: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'null' };

type Frame =
  | { kind: 'object'; node: Extract<OrderedJson, { kind: 'object' }>; key?: string; expectingKey: boolean }
  | { kind: 'array'; node: Extract<OrderedJson, { kind: 'array' }> };

/** Strict JSON only; Android's permissive backup syntax requires separate handling. */
export function parseOrderedJson(text: string): OrderedJson {
  // Validate grammar without using the lossy result. The scanner preserves number lexemes.
  JSON.parse(text);
  let root: OrderedJson | undefined;
  const stack: Frame[] = [];
  let index = 0;
  const tokenPattern = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
  const attach = (node: OrderedJson) => {
    const frame = stack.at(-1);
    if (!frame) { root = node; return; }
    if (frame.kind === 'array') frame.node.items.push(node);
    else {
      if (frame.key === undefined) throw new SyntaxError('Missing object key');
      frame.node.entries.set(frame.key, node);
      frame.key = undefined;
      frame.expectingKey = false;
    }
  };
  while (index < text.length) {
    const ch = text[index];
    if (ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') { index++; continue; }
    if (ch === ':' ) { index++; continue; }
    if (ch === ',') {
      const frame = stack.at(-1);
      if (frame && frame.kind === 'object') frame.expectingKey = true;
      index++; continue;
    }
    if (ch === '}' || ch === ']') { stack.pop(); index++; continue; }
    if (ch === '{' || ch === '[') {
      if (ch === '{') {
        const node: Extract<OrderedJson, { kind: 'object' }> = { kind: 'object', entries: new Map() };
        attach(node); stack.push({ kind: 'object', node, expectingKey: true });
      } else {
        const node: Extract<OrderedJson, { kind: 'array' }> = { kind: 'array', items: [] };
        attach(node); stack.push({ kind: 'array', node });
      }
      index++; continue;
    }
    if (ch === '"') {
      const start = index++;
      while (index < text.length) {
        if (text[index] === '\\') { index += 2; continue; }
        if (text[index++] === '"') break;
      }
      const value: string = JSON.parse(text.slice(start, index));
      const frame = stack.at(-1);
      if (frame && frame.kind === 'object' && frame.expectingKey) {
        frame.key = value; frame.expectingKey = false;
      } else attach({ kind: 'string', value });
      continue;
    }
    tokenPattern.lastIndex = index;
    const token = tokenPattern.exec(text)?.[0];
    if (!token) throw new SyntaxError('Unexpected JSON token');
    index += token.length;
    if (token === 'null') attach({ kind: 'null' });
    else if (token === 'true' || token === 'false') attach({ kind: 'boolean', value: token === 'true' });
    else attach({ kind: 'number', raw: token });
  }
  if (!root || stack.length) throw new SyntaxError('Incomplete JSON');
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
