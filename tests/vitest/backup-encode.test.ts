import { describe, expect, it } from 'vitest';
import { encode, formatFor } from '../../src/domain/backupEncode';
import type { BackupContents } from '../../src/models/backup';

const empty = (): BackupContents => ({ app: 'kuki-labu', format: 1, createdAt: 0n,
  favourites: [], history: [], setlists: [], chords: [], settings: new Map(), collections: [] });

describe('Backup encoding', () => {
  it('emits every default field in Android order', () => {
    expect(encode(empty())).toBe('{\n    "app": "kuki-labu",\n    "format": 1,\n    "createdAt": 0,\n    "favourites": [],\n    "history": [],\n    "setlists": [],\n    "chords": [],\n    "settings": {},\n    "collections": []\n}');
  });
  it('preserves signed 64-bit timestamps and ordered settings', () => {
    const sample = empty();
    sample.createdAt = 9223372036854775807n;
    sample.settings = new Map([['3', { kind: 'number', raw: '2' }], ['2', { kind: 'boolean', value: true }]]);
    const result = encode(sample);
    expect(result).toContain('"createdAt": 9223372036854775807');
    expect(result.indexOf('"3": 2')).toBeLessThan(result.indexOf('"2": true'));
    sample.createdAt = 9223372036854775808n;
    expect(() => encode(sample)).toThrow(RangeError);
  });
  it('selects the collection-compatible format', () => {
    expect(formatFor([])).toBe(1);
    expect(formatFor([{ name: 'Qux', createdAt: 0n, entries: [] }])).toBe(2);
  });
});
