// Theme tokens: stored names, the DYNAMIC fallback and colour order. Vector cases run in vectors.test.mjs.
import { describe, expect, it } from 'vitest';
import { restore } from '../../src/domain/settingsRestore.ts';
import { cssColor, isThemeAvailable, resolveLook, THEME_CHOICES, UI_STYLES } from '../../src/theme/tokens.ts';

describe('choices', () => {
  it('lists Android’s 20 styles and 9 themes', () => {
    expect(UI_STYLES).toHaveLength(20);
    expect(THEME_CHOICES).toHaveLength(9);
  });
  it('draws DYNAMIC as SYSTEM without replacing the stored choice', () => {
    const look = resolveLook('NEO_BRUTAL', 'DYNAMIC');
    expect(look).toMatchObject({ style: 'NEO_BRUTAL', theme: 'DYNAMIC', drawnTheme: 'SYSTEM' });
    expect(look.tokens).toBe(resolveLook('NEO_BRUTAL', 'SYSTEM').tokens);
    expect(THEME_CHOICES.filter((theme) => !isThemeAvailable(theme))).toEqual(['DYNAMIC']);
  });
  it('keeps a restored DYNAMIC choice in storage', () => {
    const { settings } = restore({}, new Map([['theme', { kind: 'string', value: 'DYNAMIC' }]]));
    expect(settings.theme).toBe('DYNAMIC');
    expect(resolveLook(settings.ui_style, settings.theme).drawnTheme).toBe('SYSTEM');
  });
  it.each([null, undefined, '', 'liquid_glass', 'toString'])('falls back for the stored name %s', (stored) => {
    expect(resolveLook(stored, stored)).toMatchObject({ style: 'LIQUID_GLASS', theme: 'SYSTEM' });
  });
});

describe('colours', () => {
  it('reads alpha first', () => {
    expect(cssColor('#B8FFFFFF')).toBe('rgba(255, 255, 255, 0.722)');
    expect(cssColor('#FF1D4ED8')).toBe('rgba(29, 78, 216, 1)');
    expect(cssColor('#00000000')).toBe('rgba(0, 0, 0, 0)');
  });
  it.each(['#FFFFFF', 'FF000000', '#GG000000', '#FF0000000'])('rejects %s', (value) => {
    expect(() => cssColor(value)).toThrow(RangeError);
  });
});
