import { describe, expect, it } from 'vitest';
import { parseKotlinJson } from '../../src/domain/kotlinJson';

describe('Kotlin JSON token infrastructure', () => {
  it('retains quoted and unquoted values, raw tokens, order, and duplicates', () => {
    const value = parseKotlinJson('{"3":001,"2":"\\u0031","3":hello}');
    expect(value.kind).toBe('object');
    if (value.kind !== 'object') throw new Error('Expected object');
    expect([...value.entries.keys()]).toEqual(['3', '2']);
    expect(value.occurrences.map(([key]) => key)).toEqual(['3', '2', '3']);
    expect(value.entries.get('3')).toEqual({ kind: 'primitive', raw: 'hello', text: 'hello', quoted: false });
    expect(value.entries.get('2')).toEqual({ kind: 'primitive', raw: '\\u0031', text: '1', quoted: true });
  });
  it.each(['', '{', '[1,]', '{"x":1,}', '{x:1}', '{"x" 1}', '"x" 1'])('rejects invalid container structure: %s', (value) => {
    expect(() => parseKotlinJson(value)).toThrow();
  });
  it('accepts raw control characters in quoted values as Kotlin does', () => {
    expect(parseKotlinJson('"first\nsecond"')).toEqual({ kind: 'primitive', quoted: true, raw: 'first\nsecond', text: 'first\nsecond' });
  });
  it.each(['abc\\def', '"bad\\x"', '"bad\\u123"'])('rejects invalid escape or unquoted backslash: %s', (value) => {
    expect(() => parseKotlinJson(value)).toThrow();
  });
  it('parses deeply nested unknown data without recursion', () => {
    expect(() => parseKotlinJson('['.repeat(12000) + 'false' + ']'.repeat(12000))).not.toThrow();
  });
});
