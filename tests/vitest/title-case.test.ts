import { describe, expect, it } from 'vitest';
import { display, of } from '../../src/domain/titleCase';

describe('title case', () => {
  it('applies Android whitespace, punctuation, hyphen and Unicode casing', () => {
    expect(of('  QUX\tZOR-VIM  ')).toBe('Qux Zor-Vim');
    expect(of('42QUX')).toBe('42Qux'); expect(of('ẞ-İ')).toBe('ß-İ');
  });
  it('retains mixed-case display and trims Kotlin whitespace', () => {
    expect(display(' Qux ZOR ')).toBe('Qux ZOR'); expect(display(' QUX ZOR ')).toBe('Qux Zor');
  });
});
