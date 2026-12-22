import { describe, expect, it } from 'vitest';
import { javaHexFloat } from '../../src/domain/javaHexFloat';

describe('backup Java hexadecimal floating-point parsing', () => {
  it.each([
    ['0x.8p3', 4], ['0x1p-1075', 0], ['0x1.0000000000001p-1075', Number.MIN_VALUE],
    ['0x1.fffffffffffffp1023', Number.MAX_VALUE], ['0x1p1024', Infinity],
    ['0x1.00000000000008p0', 1], ['0x1.0000000000000800001p0', 1 + Number.EPSILON],
    ['0x1.fffffffffffff8p-1023', 2 ** -1022],
  ])('rounds %s like Java', (input, expected) => expect(javaHexFloat(input)).toBe(expected));
  it('preserves negative zero', () => expect(Object.is(javaHexFloat('-0x1p-1075'), -0)).toBe(true));
  it.each(['0x.p2', '0x1', '0x1p', '0x1p2x', '0x1p1.5'])('rejects %s', (input) => expect(javaHexFloat(input)).toBeNull());
});
