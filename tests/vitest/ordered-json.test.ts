import { describe, expect, it } from 'vitest';
import { parseOrderedJson, stringifyOrderedJson } from '../../src/domain/orderedJson';

describe('ordered JSON infrastructure', () => {
  it('preserves full-width integer and number lexemes without precision loss', () => {
    const raw = '{"large":9223372036854775807,"small":-9223372036854775808,"exponent":1e+42,"decimal":-0.0}';
    expect(stringifyOrderedJson(parseOrderedJson(raw))).toBe(raw);
  });
  it('preserves insertion order and replaces duplicate keys at their first position', () => {
    const raw = '{"3":1,"2":2,"3":3,"__proto__":{"x":1}}';
    expect(stringifyOrderedJson(parseOrderedJson(raw))).toBe('{"3":3,"2":2,"__proto__":{"x":1}}');
  });
  it('handles nested arrays, empty containers, escapes, booleans and null', () => {
    const raw = '{"x":[{},[],"a\\\"b\\n\\u263a",true,false,null,{"y":"z"}]}';
    expect(JSON.parse(stringifyOrderedJson(parseOrderedJson(raw)))).toEqual(JSON.parse(raw));
  });
  it.each(['', '{', '[1,]', '{"x":01}', '{x:1}', '1 2', '"bad\\q"'])('rejects malformed strict JSON: %s', (input) => {
    expect(() => parseOrderedJson(input)).toThrow();
  });
  it('handles deeply nested arrays without recursive parser or serializer calls', () => {
    const raw = '['.repeat(12000) + '1' + ']'.repeat(12000);
    expect(stringifyOrderedJson(parseOrderedJson(raw))).toBe(raw);
  });
  it('rejects invalid manufactured numeric nodes', () => {
    expect(() => stringifyOrderedJson({ kind: 'number', raw: '1,2' })).toThrow();
  });
});
