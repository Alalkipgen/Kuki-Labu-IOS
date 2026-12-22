import { describe, expect, it } from 'vitest';
import { boundedName, decode, encode, parse } from '../../src/domain/setlistShare';

describe('setlist share', () => {
  it('preserves book and number identities, order, and Android JSON bytes', () => {
    const keys = [{ bookId: 'synthetic', number: 1 }, { bookId: 'other', number: 1 }];
    const file = encode('Qux', keys);
    expect(file).toBe('{\n    "name": "Qux",\n    "entries": [\n        {\n            "book": "synthetic",\n            "number": 1\n        },\n        {\n            "book": "other",\n            "number": 1\n        }\n    ]\n}');
    expect(decode(file)).toEqual({ name: 'Qux', keys });
  });
  it('validates before deduplicating trimmed keys and ignores unknown fields', () => {
    expect(parse('{"name":"  Qux ","extra":true,"entries":[{"book":" a ","number":1},{"book":"a","number":1},{"book":"b","number":1},{"book":" ","number":3}]}')).toEqual({ kind: 'ok', name: 'Qux', keys: [{ bookId: 'a', number: 1 }, { bookId: 'b', number: 1 }] });
  });
  it('checks text and distinct entry limits', () => {
    expect(parse(' '.repeat(65537))).toEqual({ kind: 'tooLarge' });
    const entries = Array.from({ length: 501 }, (_, i) => ({ book: 'x', number: i + 1 }));
    expect(parse(JSON.stringify({ name: 'Qux', entries }))).toEqual({ kind: 'tooLarge' });
    expect(parse(JSON.stringify({ name: 'Qux', entries: [...entries.slice(0, 500), entries[0]] })).kind).toBe('ok');
  });
  it('bounds names after Kotlin whitespace trimming', () => expect(boundedName(`  ${'x'.repeat(105)} `)).toBe('x'.repeat(100)));
  it.each(['{}', '{"name":"Qux"}', '{"name":" ","entries":[]}', '{"name":"Qux","entries":[{"book":"x","number":1.5}]}'])('rejects invalid shared text', (raw) => expect(decode(raw)).toBeNull());
});
