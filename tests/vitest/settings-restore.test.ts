import { describe, expect, it } from 'vitest';
import type { BackupSetting } from '../../src/models/backup';
import { restore } from '../../src/domain/settingsRestore';
import { parse } from '../../src/domain/backup';
import { defaults, parseSavedThemes, serializeSavedThemes } from '../../src/domain/uiVariants';
const str = (value: string): BackupSetting => ({ kind: 'string', value });
const num = (raw: string): BackupSetting => ({ kind: 'number', raw });
describe('settings restore', () => {
  it('does not reset anything without a known correctly typed key', () => {
    const current = { theme: 'DARK', reader_text_step: 2 };
    expect(restore(current, new Map([['theme', num('1')], ['unknown', str('x')]]))).toEqual({ settings: current, count: 0 });
  });
  it('resets ordinary settings, preserves non-resettable keys and rejects wrong types', () => {
    const result = restore({ theme: 'DARK', favourites_tip_dismissed: true, reader_text_step: 3 },
      new Map([['show_solfa', { kind: 'boolean', value: false }], ['reader_text_step', num('1.0')]]));
    expect(result).toEqual({ settings: { show_solfa: false, favourites_tip_dismissed: true }, count: 1 });
  });
  it('merges phone-first themes and searches, but phone values win per-song durations', () => {
    const phone = serializeSavedThemes([{ id: 'a', name: 'Sample', baseStyleName: 'A', overrides: defaults() }]);
    const backup = serializeSavedThemes([{ id: 'b', name: ' sample ', baseStyleName: 'B', overrides: defaults() },
      { id: 'c', name: 'Other', baseStyleName: 'C', overrides: defaults() }]);
    const result = restore({ per_song_auto_scroll: 'a:1=70', saved_custom_themes: phone, recent_searches: 'alpha\nbeta' },
      new Map([['per_song_auto_scroll', str('a:1=100\nb:1=80')], ['saved_custom_themes', str(backup)], ['recent_searches', str('beta\nGamma\n  ')]]));
    expect(result.count).toBe(3); expect(result.settings.per_song_auto_scroll).toBe('b:1=80\na:1=70');
    expect(result.settings.recent_searches).toBe('alpha\nbeta\nGamma');
    expect(parseSavedThemes(result.settings.saved_custom_themes ?? null).map((theme) => theme.id)).toEqual(['a', 'c']);
  });
  it('retains Android literal semantics for exponent settings before re-encoding', () => {
    for (const [token, expected] of [['1e2', 100], ['1e', 1], ['1e++2', 100], ['100e-1', 10]] as const) {
      const parsed = parse(`{\"app\":\"kuki-labu\",\"format\":1,\"settings\":{\"reader_text_step\":${token}}}`);
      expect(parsed.kind).toBe('ok');
      if (parsed.kind === 'ok') expect(restore({}, parsed.contents.settings).settings.reader_text_step).toBe(expected);
    }
    const bool = parse('{\"app\":\"kuki-labu\",\"format\":1,\"settings\":{\"show_solfa\":FALSE}}');
    expect(bool.kind).toBe('ok');
    if (bool.kind === 'ok') expect(restore({}, bool.contents.settings).settings.show_solfa).toBe(false);
    const parsed = parse('{\"app\":\"kuki-labu\",\"format\":1,\"settings\":{\"theme\":NaN}}');
    expect(parsed.kind).toBe('ok');
    if (parsed.kind === 'ok') expect(restore({}, parsed.contents.settings).count).toBe(0);
  });
  it('keeps merged settings untouched if omitted', () => {
    expect(restore({ per_song_auto_scroll: 'a:1=70', recent_searches: 'alpha' }, new Map([['theme', str('LIGHT')]])).settings)
      .toEqual({ per_song_auto_scroll: 'a:1=70', recent_searches: 'alpha', theme: 'LIGHT' });
  });
});
