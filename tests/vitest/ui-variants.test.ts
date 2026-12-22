import { describe, expect, it } from 'vitest';
import * as codec from '../../src/domain/uiVariants';
describe('UI variants', () => {
  it('coerces unknown enums and missing fields as Android', () => {
    const defaults = codec.defaults();
    expect(codec.parseOverrides('{"cardStyle":"UNKNOWN","showRecentlyViewed":"false"}'))
      .toEqual({ ...defaults, showContinueCard: false });
    expect(codec.parseOverrides('{"cardStyle":"GLASS","glassBlurDp":1.0}')).toEqual(defaults);
  });
  it('round trips saved themes and keeps selected reader choices', () => {
    const value = { ...codec.defaults(), showContinueCard: false, listDensity: 'COZY' };
    const themes = codec.addTheme([], ' Sample ', 'LIQUID_GLASS', value, '1');
    expect(codec.parseSavedThemes(codec.serializeSavedThemes(themes))).toEqual(themes);
    expect(codec.parseSavedThemes('[{"id":123,"name":"x","baseStyleName":"x","overrides":{}}]')).toEqual([]);
    expect(codec.keptAcrossPresets(value)).toMatchObject({ showContinueCard: false, listDensity: 'COZY' });
    expect(codec.addTheme(themes, 'sample', 'LIQUID_GLASS', value, '2')).toHaveLength(1);
    expect(codec.deleteTheme(themes, '1')).toEqual([]);
  });
});
