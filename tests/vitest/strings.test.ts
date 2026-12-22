import { describe, expect, it } from 'vitest';
import { formatPlural, formatString, strings } from '../../src/strings.gen';

describe('Strings: generated resources', () => {
  it('formats indexed integer and escaped percent', () => {
    expect(formatString('settings_app_text_size_value', 125)).toBe('125%');
    expect(() => formatString('settings_app_text_size_value', 'bad')).toThrow();
  });
  it('uses the Android one and other plural forms', () => {
    expect(formatPlural('backup_history', 1)).toBe(strings.backup_history.one.replace('%d', '1'));
    expect(formatPlural('backup_history', 2)).toBe(strings.backup_history.other.replace('%d', '2'));
    expect(() => formatPlural('app_name', 1)).toThrow();
  });
});
