// Backup JSON parsing: preserve Android's raw primitive tokens and object order.
export type KotlinJson =
  | { kind: 'object'; entries: Map<string, KotlinJson>; occurrences: [string, KotlinJson][] }
  | { kind: 'array'; items: KotlinJson[] }
  | { kind: 'primitive'; raw: string; text: string; quoted: boolean };
type ObjFrame = { kind: 'object'; node: Extract<KotlinJson, { kind: 'object' }>; state: 'firstKey' | 'key' | 'colon' | 'value' | 'comma'; key?: string };
type ArrayFrame = { kind: 'array'; node: Extract<KotlinJson, { kind: 'array' }>; state: 'firstValue' | 'value' | 'comma' };
type Frame = ObjFrame | ArrayFrame;

/** Parse JSON structure while preserving unquoted literals for Android's typed decoder. */
export function parseKotlinJson(input: string): KotlinJson {
  const frames: Frame[] = [];
  let root: KotlinJson | undefined;
  let pos = 0;
  const whitespace = () => { while (pos < input.length && /[ \t\r\n]/.test(input[pos])) pos++; };
  const quoted = () => {
    const start = pos++;
    let canonical = '"';
    while (pos < input.length) {
      const char = input[pos++];
      if (char === '\\') {
        if (pos >= input.length) throw new SyntaxError('Incomplete escape');
        const escaped = input[pos++];
        if (escaped === 'u') {
          const digits = input.slice(pos, pos + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(digits)) throw new SyntaxError('Invalid Unicode escape');
          canonical += `\\u${digits}`; pos += 4;
        } else {
          if (!'"\\/bfnrt'.includes(escaped)) throw new SyntaxError('Invalid escape');
          canonical += `\\${escaped}`;
        }
      } else if (char === '"') {
        const raw = input.slice(start + 1, pos - 1);
        return { raw, text: JSON.parse(canonical + '"') as string };
      } else {
        const code = char.charCodeAt(0);
        canonical += code < 32 ? `\\u${code.toString(16).padStart(4, '0')}` : char;
      }
    }
    throw new SyntaxError('Unterminated string');
  };
  const attach = (node: KotlinJson) => {
    const frame = frames.at(-1);
    if (!frame) {
      if (root) throw new SyntaxError('Multiple top-level values');
      root = node;
    } else if (frame.kind === 'array') {
      if (frame.state !== 'firstValue' && frame.state !== 'value') throw new SyntaxError('Unexpected array value');
      frame.node.items.push(node); frame.state = 'comma';
    } else {
      if (frame.state !== 'value' || frame.key === undefined) throw new SyntaxError('Unexpected object value');
      frame.node.occurrences.push([frame.key, node]); frame.node.entries.set(frame.key, node); frame.key = undefined; frame.state = 'comma';
    }
  };
  const value = () => {
    if (input[pos] === '{') {
      const node: Extract<KotlinJson, { kind: 'object' }> = { kind: 'object', entries: new Map(), occurrences: [] };
      attach(node); frames.push({ kind: 'object', node, state: 'firstKey' }); pos++; return;
    }
    if (input[pos] === '[') {
      const node: Extract<KotlinJson, { kind: 'array' }> = { kind: 'array', items: [] };
      attach(node); frames.push({ kind: 'array', node, state: 'firstValue' }); pos++; return;
    }
    if (input[pos] === '"') {
      const token = quoted(); attach({ kind: 'primitive', ...token, quoted: true }); return;
    }
    const start = pos;
    while (pos < input.length && !/[ \t\r\n{}\[\],:"\\\\]/.test(input[pos])) pos++;
    if (start === pos) throw new SyntaxError('Expected a value');
    const raw = input.slice(start, pos);
    attach({ kind: 'primitive', raw, text: raw, quoted: false });
  };
  while (true) {
    whitespace();
    const frame = frames.at(-1);
    if (!frame) {
      if (root) {
        if (pos !== input.length) throw new SyntaxError('Trailing content');
        return root;
      }
      if (pos === input.length) throw new SyntaxError('Empty input');
      value(); continue;
    }
    if (pos === input.length) throw new SyntaxError('Incomplete container');
    if (frame.kind === 'object') {
      if (frame.state === 'firstKey' && input[pos] === '}') { pos++; frames.pop(); continue; }
      if (frame.state === 'firstKey' || frame.state === 'key') {
        if (input[pos] !== '"') throw new SyntaxError('Expected quoted object key');
        frame.key = quoted().text; frame.state = 'colon'; continue;
      }
      if (frame.state === 'colon') {
        if (input[pos++] !== ':') throw new SyntaxError('Expected colon');
        frame.state = 'value'; continue;
      }
      if (frame.state === 'value') { value(); continue; }
      if (input[pos] === '}') { pos++; frames.pop(); continue; }
      if (input[pos++] !== ',') throw new SyntaxError('Expected comma');
      frame.state = 'key'; continue;
    }
    if (frame.state === 'firstValue' && input[pos] === ']') { pos++; frames.pop(); continue; }
    if (frame.state === 'firstValue' || frame.state === 'value') { value(); continue; }
    if (input[pos] === ']') { pos++; frames.pop(); continue; }
    if (input[pos++] !== ',') throw new SyntaxError('Expected comma');
    frame.state = 'value';
  }
}
