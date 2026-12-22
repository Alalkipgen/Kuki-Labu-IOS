import { describe, expect, it } from 'vitest';
import { parseOrderedJson, stringifyOrderedJson, prettyOrderedJson } from '../../src/domain/orderedJson';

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
  it('preserves duplicate-key order across nested objects and arrays', () => {
    const raw = '{"o":{"b":1,"a":[1,{"z":3,"z":4}],"b":2},"tail":-12.5e+3}';
    const result = '{"o":{"b":2,"a":[1,{"z":4}]},"tail":-12.5e+3}';
    expect(stringifyOrderedJson(parseOrderedJson(raw))).toBe(result);
  });
  it('decodes escaped keys and surrogate strings without changing number lexemes', () => {
    const input = '{"\\u0061":"\\ud83d\\ude00","n":-0.0e+10}';
    expect(stringifyOrderedJson(parseOrderedJson(input))).toBe('{"a":"😀","n":-0.0e+10}');
  });
  it('keeps strict JSON distinct from the more permissive Kotlin token grammar', () => {
    for (const input of ['1e', '001', '"raw\\n\u0001control"', '{"x":true,}']) {
      expect(() => parseOrderedJson(input)).toThrow();
    }
  });
  it('handles deeply nested arrays without recursive parser or serializer calls', () => {
    const raw = '['.repeat(12000) + '1' + ']'.repeat(12000);
    expect(stringifyOrderedJson(parseOrderedJson(raw))).toBe(raw);
  });
  it('uses Android four-space formatting for nested values and empty containers', () => {
    const input = '{"3":9223372036854775807,"2":[{"x":"y"},[],true]}';
    const expected = '{\n    "3": 9223372036854775807,\n    "2": [\n        {\n            "x": "y"\n        },\n        [],\n        true\n    ]\n}';
    expect(prettyOrderedJson(parseOrderedJson(input))).toBe(expected);
  });
  it('formats scalar and empty containers without extra whitespace', () => {
    for (const value of ['null', '[]', '{}', '1e2', '"qux"']) {
      expect(prettyOrderedJson(parseOrderedJson(value))).toBe(value);
    }
  });
  it('rejects invalid manufactured numeric nodes', () => {
    expect(() => stringifyOrderedJson({ kind: 'number', raw: '1,2' })).toThrow();
  });
});
