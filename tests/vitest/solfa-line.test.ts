import { describe, expect, it } from 'vitest';
import { parse, display } from '../../src/domain/solfaLine';
describe('solfa line', () => {
  it('formats note names and optional synthetic starts', () => {
    expect(parse('Doh is ab, foo.')).toEqual({ key: 'A♭', start: 'foo' });
    expect(display('Doh is c#')).toBe('Doh is C♯');
    expect(display(' unknown ')).toBe('unknown');
  });
});
