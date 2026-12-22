import { describe, expect, it } from 'vitest';
import { encode, parse } from '../../src/domain/backup';

describe('backup decimal settings compatibility', () => {
  it.each([
    ['1e23', '9.999999999999999E22'],
    ['1.424047269444609e-306', '1.4240472694446089E-306'],
    ['2.4369319274504397e25', '2.4369319274504396E25'],
    ['1.9342813121486307e25', '1.9342813121486306E25'],
    ['1.9400994884341945e25', '1.9400994884341944E25'],
    ['3.6131332396758635e25', '3.6131332396758634E25'],
    ['2.5138990223946153e25', '2.5138990223946152E25'],
  ])('preserves the Android 17 canonical form for %s', (input, expected) => {
    const result = parse(`{"app":"kuki-labu","format":1,"settings":{"n":${input}}}`);
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') expect(encode(result.contents)).toContain(`"n": ${expected}`);
  });
});
