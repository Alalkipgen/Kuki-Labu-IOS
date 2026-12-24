// A customized look (W-138): the Customizer's choices drawn as the style rule's own declarations,
// set inline on <html> (or on the Customizer's pages for its draft), so every screen follows at once.
import specs from 'virtual:kl-specs';
import { defaults, type UiVariantOverrides } from '../domain/uiVariants.ts';
import { declarations } from './css.ts';
import { cssColor } from './tokens.ts';
import { boundary, hex, numberBadge, over, parse, resolveSpec } from './variants.ts';

// The choices that change colours, sizes or shapes; the rest change what screens draw.
const DRAWN = ['cardStyle', 'cardBorderWeight', 'cornerRadius', 'glassBlurDp', 'accentColor', 'badgeStyle', 'dockStyle', 'listDensity'];
const PADS: Record<string, number> = { COMPACT: 8, BALANCED: 12, COZY: 16 };
const base = defaults();

export const baseSpec = (style: string | null) => specs[style ?? ''] ?? specs.LIQUID_GLASS!;

// <html> carries nothing at the defaults; the Customizer's draft and samples (whole) always draw
// theirs, so a reset draft does not inherit <html>'s saved choices (W-140).
export function customCss(style: string | null, o: UiVariantOverrides, whole = false): string {
  if (!whole && DRAWN.every((key) => o[key] === base[key])) return '';
  const start = baseSpec(style), spec = resolveSpec(start, o), dock = o.dockStyle as string | null;
  const pill = dock === 'GLASS_PILL' || dock === 'STANDARD_PILL';
  const css = [declarations(spec, { dock: pill ? { kind: 'rounded', topStartDp: 28 } : start.dock, ...(pill ? { dockItem: { kind: 'rounded', topStartDp: 22 } } : {}) })];
  const pad = PADS[o.listDensity as string] ?? 12;
  css.push(`--kl-row-pad:${pad}px`, `--kl-row-min:${pad * 2 + 28}px`);
  if (dock === 'GLASS_PILL') css.push(`--kl-dock-blur:blur(${spec.glassBlurRadius}px) saturate(160%)`, `--kl-dock-shadow:0 8px 24px ${cssColor(spec.decor.collapsedShadow)}`);
  else if (dock === 'STANDARD_PILL') css.push('--kl-dock-blur:none', '--kl-dock-shadow:0 1px 3px rgba(0, 0, 0, 0.08),0 4px 12px rgba(0, 0, 0, 0.06)');
  else css.push('--kl-dock-blur:var(--kl-blur)', '--kl-dock-shadow:var(--kl-shadow)');
  const kind = o.badgeStyle as string | null;
  if (kind) {
    const badge = numberBadge(spec, kind);
    css.push(`--kl-nb-bg:${cssColor(badge.bg)}`, `--kl-nb-text:${cssColor(badge.text)}`, `--kl-nb-border:${badge.border ? cssColor(badge.border) : 'transparent'}`,
      `--kl-nb-radius:${badge.radius}px`);
  }
  return css.join(';');
}

// What the boot script and <html> carry besides the declarations: list cards and the slider look.
export const customAttrs = (o: UiVariantOverrides): { list: string; slider: string } =>
  ({ list: String(o.hymnListLayout ?? 'ONE_PANEL'), slider: String(o.sliderStyle ?? 'SLIM_MINIMAL') });

// An unselected tile's outline in the Customizer (optionTileBorder): it reads on the card it sits
// on (on glass, also its frosted tint) and on its own card fill, even when the border is Borderless.
export function tileBorder(style: string | null, o: UiVariantOverrides): string {
  const spec = resolveSpec(baseSpec(style), o), card = parse(spec.cardBg), canvas = parse(spec.canvasBg);
  const fills = spec.surfaceKind === 'GLASS' ? [card, parse(spec.glassTint)] : [card];
  return cssColor(hex(boundary(spec, parse(spec.cardBorder), [...fills, ...fills.map((fill) => over(card, over(fill, canvas)))])));
}
