// WCAG AA over every style × theme case of theme-tokens.json (docs/DESIGN.md §10): 4.5:1 for
// text (accent, button, pill and badge text included), 3:1 only for the large hero titles and the
// active tab's pill. Translucent fills are composited over the style's page.
import { describe, expect, it } from 'vitest';
import vectors from '../../upstream/vectors/theme-tokens.json';
import { resolveLook, THEME_CHOICES, UI_STYLES } from '../../src/theme/tokens.ts';

type Rgb = number[];
const channels = (argb: string): [Rgb, number] =>
  [[3, 5, 7].map((i) => parseInt(argb.slice(i, i + 2), 16)), parseInt(argb.slice(1, 3), 16) / 255];
const over = (argb: string, base: Rgb): Rgb => {
  const [top, alpha] = channels(argb);
  return top.map((c, i) => c * alpha + base[i]! * (1 - alpha));
};
const luminance = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map((value) => { const v = value / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (fg: string, bg: Rgb): number => {
  const a = luminance(over(fg, bg)), b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

type Spec = (typeof vectors.styles)['LIQUID_GLASS']['spec'];
function pairs(s: Spec): [string, number, number][] {
  const [page] = channels(s.canvasBg);
  const card = over(s.cardBg, page), sheet = over(s.decor.sheetBg, page), nav = over(s.navBg, page);
  const c = s.colors, body = 4.5, large = 3;
  const list: [string, number, string, Rgb][] = [
    ['body/page', body, c.onSurface, page], ['body/card', body, c.onSurface, card], ['body/sheet', body, c.onSurface, sheet],
    ['body/chorus', body, c.onSurface, over(s.chorusBg, page)],
    ['variant/page', body, c.onSurfaceVariant, page], ['variant/card', body, c.onSurfaceVariant, card],
    ['variant/sheet', body, c.onSurfaceVariant, sheet],
    ['accent/page', body, c.primary, page], ['accent/card', body, c.primary, card], ['accent/sheet', body, c.primary, sheet],
    ['onAccent', body, c.onPrimary, over(c.primary, page)],
    ['pillActive', body, s.pillActiveText, over(s.pillActiveBg, page)],
    ['pillInactive', body, s.pillInactiveText, over(s.pillInactiveBg, page)],
    ['badge/page', body, s.badgeText, over(s.badgeBg, page)], ['badge/card', body, s.badgeText, over(s.badgeBg, card)],
    ['heroTitle/start', large, s.heroTitle, over(s.heroStart, page)], ['heroTitle/end', large, s.heroTitle, over(s.heroEnd, page)],
    ['heroSubtitle/start', large, s.heroSubtitle, over(s.heroStart, page)], ['heroSubtitle/end', large, s.heroSubtitle, over(s.heroEnd, page)],
    ['navActive', large, s.navActiveTint, over(s.navActiveBg, nav)], ['navInactive', body, s.navInactiveTint, nav],
  ];
  return list.map(([name, min, fg, bg]) => [name, min, ratio(fg, bg)]);
}

// Android's own colours, which the web may not change: large hero text just under 3:1. Each is
// pinned at its measured ratio, so it cannot get worse either.
const ANDROID_EXCEPTIONS: Record<string, number> = {
  'BENTO_VIBRANT heroSubtitle/start': 2.49,
  'BENTO_VIBRANT heroTitle/start': 2.99,
  'SOFT_CLAY heroSubtitle/end': 2.99,
};

describe('contrast', () => {
  it('covers all 20 styles under all 9 themes', () => {
    for (const style of UI_STYLES) {
      for (const theme of THEME_CHOICES) expect(resolveLook(style, theme).tokens).toBeDefined();
    }
    const covered = new Set(vectors.cases.map((c) => `${c.style} ${c.theme}`));
    for (const style of UI_STYLES) {
      // DYNAMIC has no vector case: iPhone draws it as SYSTEM.
      for (const theme of THEME_CHOICES) expect(covered).toContain(`${style} ${resolveLook(style, theme).drawnTheme}`);
    }
  });

  it('meets AA for every case, except the listed Android colours', () => {
    const below: Record<string, number> = {};
    for (const { tokensRef } of vectors.cases) {
      for (const [pair, min, value] of pairs(vectors.styles[tokensRef as keyof typeof vectors.styles].spec as Spec)) {
        if (value < min) below[`${tokensRef} ${pair}`] = Math.round(value * 100) / 100;
      }
    }
    expect(below).toEqual(ANDROID_EXCEPTIONS);
  });
});
