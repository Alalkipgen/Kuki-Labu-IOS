// The Customizer's look (W-138): Android's UiVariantResolver on every style keeps the accent and
// borders readable, and draws as plain CSS declarations iOS 15.4 reads.
import { describe, expect, it } from 'vitest';
import { defaults, variantChoices, type UiVariantOverrides } from '../../src/domain/uiVariants.ts';
import { cssColor, UI_STYLES } from '../../src/theme/tokens.ts';
import { baseSpec, customAttrs, customCss, tileBorder } from '../../src/theme/customLook.ts';
import { ACCENTS, contrast, numberBadge, over, parse, presetChoice, resolveSpec } from '../../src/theme/variants.ts';

const custom = (patch: UiVariantOverrides): UiVariantOverrides => ({ ...defaults(), ...patch });
const declared = (css: string) => Object.fromEntries(css.split(';').map((part) => [part.slice(0, part.indexOf(':')), part.slice(part.indexOf(':') + 1)]));

describe('customized look', () => {
  it('draws nothing at the defaults', () => {
    for (const style of [null, ...UI_STYLES]) expect(customCss(style, defaults())).toBe('');
    expect(customCss('LIQUID_GLASS', custom({ lyricsHeaderStyle: 'CLASSIC', iconPack: 'SHARP' }))).toBe('');
    expect(customAttrs(defaults())).toEqual({ list: 'ONE_PANEL', slider: 'SLIM_MINIMAL' });
  });

  it('keeps every accent readable on the page and cards of every style and card architecture', () => {
    for (const style of UI_STYLES) {
      for (const card of [null, ...variantChoices('cardStyle')]) {
        for (const accent of Object.keys(ACCENTS)) {
          const spec = resolveSpec(baseSpec(style), custom({ cardStyle: card, accentColor: accent }));
          const canvas = parse(spec.canvasBg), fill = over(parse(spec.cardBg), canvas), ink = parse(spec.colors.primary);
          const where = `${style} ${card} ${accent}`;
          expect(contrast(ink, canvas), where).toBeGreaterThanOrEqual(4.5);
          expect(contrast(ink, fill), where).toBeGreaterThanOrEqual(4.5);
          expect(contrast(parse(spec.pillActiveText), parse(spec.pillActiveBg)), where).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('keeps chosen card borders 3:1 on the page and the card', () => {
    for (const style of UI_STYLES) {
      for (const weight of ['HAIRLINE', 'BOLD']) {
        const spec = resolveSpec(baseSpec(style), custom({ cardBorderWeight: weight }));
        const canvas = parse(spec.canvasBg), fill = over(parse(spec.cardBg), canvas), stroke = over(parse(spec.cardBorder), fill);
        expect(contrast(stroke, fill), `${style} ${weight}`).toBeGreaterThanOrEqual(3);
        expect(contrast(stroke, canvas), `${style} ${weight}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('draws a whole draft at the defaults, so the Customizer shows a reset look over a customized page', () => {
    for (const style of UI_STYLES) {
      const css = declared(customCss(style, defaults(), true));
      expect(css['--kl-accent'], style).toBe(cssColor(baseSpec(style).colors.primary));
      expect(css).toMatchObject({ '--kl-dock-blur': 'var(--kl-blur)', '--kl-dock-shadow': 'var(--kl-shadow)', '--kl-row-pad': '12px' });
    }
    expect(declared(customCss('LIQUID_GLASS', custom({ dockStyle: 'STANDARD_PILL' }), true))['--kl-dock-blur']).toBe('none');
  });

  it('draws plain declarations: no color-mix, eight-digit hex, NaN or undefined', () => {
    const choices = [custom({ accentColor: 'GOLD' }), custom({ cardStyle: 'GLASS', glassBlurDp: 40 }), custom({ cardStyle: 'BRUTAL', cornerRadius: 'PILL', cardBorderWeight: 'NONE' }),
      custom({ dockStyle: 'GLASS_PILL', badgeStyle: 'MONOSPACE_TAG', listDensity: 'COZY' }), custom({ dockStyle: 'STANDARD_PILL', badgeStyle: 'TYPO_ONLY', cardStyle: 'CYBER_CUT' })];
    for (const style of UI_STYLES) {
      for (const choice of choices) {
        const css = customCss(style, choice);
        expect(css).not.toMatch(/color-mix|NaN|undefined|#[0-9A-Fa-f]{8}\b/);
        for (const part of css.split(';')) expect(part, `${style} ${part}`).toMatch(/^(--[a-z-]+|color-scheme):\S/);
        expect(tileBorder(style, choice)).toMatch(/^rgba\(/);
      }
    }
  });

  it('applies the chosen corners, border weight, blur, accent and density', () => {
    const css = declared(customCss('LIQUID_GLASS', custom({ cornerRadius: 'SHARP', cardBorderWeight: 'BOLD', glassBlurDp: 40, accentColor: 'BLUE', listDensity: 'COMPACT' })));
    expect(css).toMatchObject({ '--kl-radius-card': '4px', '--kl-radius-hero': '6px', '--kl-radius-badge': '3px', '--kl-card-border-width': '2.25px',
      '--kl-blur': 'blur(32px) saturate(160%)', '--kl-accent': 'rgba(29, 78, 216, 1)', '--kl-row-pad': '8px', '--kl-row-min': '44px' });
    const brutal = declared(customCss('NORDIC_ZEN', custom({ cardStyle: 'BRUTAL' })));
    expect(brutal['--kl-shadow']).toMatch(/^3\.5px 3\.5px 0 /);
    expect(declared(customCss('M3_EXPRESSIVE', custom({ dockStyle: 'GLASS_PILL' })))).toMatchObject({ '--kl-radius-dock': '999px', '--kl-radius-dock-item': '22px' });
    expect(customAttrs(custom({ hymnListLayout: 'SEPARATE_CARDS', sliderStyle: 'CHUNKY_RETRO' }))).toEqual({ list: 'SEPARATE_CARDS', slider: 'CHUNKY_RETRO' });
  });

  it('names what each preset draws itself, and reads number badges on the card', () => {
    expect(presetChoice(baseSpec('LIQUID_GLASS'), 'cardStyle')).toBe('GLASS');
    expect(presetChoice(baseSpec('NEO_BRUTAL'), 'cardStyle')).toBe('BRUTAL');
    expect(presetChoice(baseSpec('NORDIC_ZEN'), 'dockStyle')).toBe('FLAT_EDITORIAL');
    for (const style of UI_STYLES) {
      const spec = baseSpec(style), card = over(parse(spec.cardBg), parse(spec.canvasBg));
      for (const kind of variantChoices('badgeStyle')) {
        const badge = numberBadge(spec, kind);
        expect(contrast(parse(badge.text), over(parse(badge.bg), card)), `${style} ${kind}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
