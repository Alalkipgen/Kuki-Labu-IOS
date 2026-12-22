import { describe, expect, it } from 'vitest';
import { text } from '../../src/domain/normalize';
import { strip } from '../../src/domain/repeatMarks';

describe('Scaffold toolchain: existing domain modules', () => {
  it('executes the TypeScript normalize module', () => {
    expect(text('  ALPHA  ', {})).toBe('alpha');
  });
  it('executes the TypeScript repeat marks module', () => {
    expect(strip('synthetic (2)')).toBe('synthetic');
    expect(strip('synthetic (10)')).toBe('synthetic (10)');
  });
});
