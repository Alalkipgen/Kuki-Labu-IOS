import { describe, expect, it } from 'vitest';
import { parseKotlinLong } from '../../src/domain/kotlinInteger';

describe('backup integer validation', () => {
  it.each([
    ['0', 0n], ['-0', 0n], ['001', 1n], ['-001', -1n],
    ['9223372036854775807', 9223372036854775807n],
    ['-9223372036854775808', -9223372036854775808n],
    ['1e2', 100n], ['1e+2', 100n], ['10e-1', 1n], ['-10e-1', -1n],
    ['0e-100000', 0n], ['1e-2147483649', 0n], ['-92233720368547758080e-1', 0n],
  ])('decodes %s as Android Long', (raw, expected) => {
    expect(parseKotlinLong(raw)).toBe(expected);
  });
  it.each(['', '-', '+1', '1.0', 'hello', '1e', '1e+', '1e-', '1e1-2', '1e++2', '1e+-2', '1e2+3', '1e-1', '1e999', '0e99999',
    '9223372036854775808', '-9223372036854775809', '9223372036854775807e0', '--1'])
  ('rejects invalid integer token %s', (raw) => { expect(parseKotlinLong(raw)).toBeNull(); });
});
