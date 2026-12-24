// Theme CSS: one rule per Android style, from the generated tokens (docs/DESIGN.md §3). The build
// serves it as virtual:kl-themes.css; <html data-style> picks a rule. A customized look draws the
// same declarations at run time from the style's spec with the Customizer's choices (W-138).
import { readerBadgeColors, readerSplitBadgeColors } from '../models/readerBadge.ts';
import { styleTokens } from './tokens.gen.ts';
import { cssColor, UI_STYLES, type UiStyle } from './tokens.ts';
import { dockButtons, hex } from './variants.ts';

// The part of Android's AppStyleSpec the web draws (colours #AARRGGBB, sizes in dp).
export interface ThemeSpec {
  isDark: boolean; surfaceKind: string; backdropKind: string; dockKind: string; badgeMonospace: boolean;
  colors: Record<'primary' | 'onPrimary' | 'surface' | 'surfaceContainer' | 'onSurface' | 'onSurfaceVariant' | 'outline' | 'outlineVariant' | 'error' | 'scrim', string>;
  canvasBg: string; cardBg: string; cardBorder: string; brutalShadow: string | null; glassTint: string;
  cardBorderWidth: number; cardRadius: number; heroRadius: number; badgeRadius: number; cardElevation: number; glassBlurRadius: number;
  heroStart: string; heroEnd: string; heroBorder: string; heroTitle: string; heroSubtitle: string; heroArrowBg: string; heroArrowTint: string;
  pillActiveBg: string; pillActiveText: string; pillInactiveBg: string; pillInactiveText: string; pillInactiveBorder: string;
  iconButtonBg: string; iconButtonTint: string; iconButtonBorder: string; badgeBg: string; badgeText: string; badgeBorder: string | null;
  navBg: string; navBorder: string; navActiveBg: string; navActiveTint: string; navInactiveTint: string;
  chorusBg: string; chorusBorder: string; chorusBarStart: string; chorusBarEnd: string; heartColor: string;
  decor: { sheetBg: string; sheen: readonly string[]; specularRim: readonly string[]; collapsedShadow: string; auraGlow: string; meshBase: readonly string[]; meshOrbs: readonly string[] };
}
type Spec = ThemeSpec;
// A null colour (badgeBorder on some styles) is no colour at all, as Android draws no border.
const colours: Record<string, (spec: Spec) => string | null> = {
  bg: (s) => s.canvasBg,
  surface: (s) => s.colors.surface,
  'surface-container': (s) => s.colors.surfaceContainer,
  'on-surface': (s) => s.colors.onSurface,
  'on-surface-variant': (s) => s.colors.onSurfaceVariant,
  accent: (s) => s.colors.primary,
  'on-accent': (s) => s.colors.onPrimary,
  outline: (s) => s.colors.outline,
  'outline-variant': (s) => s.colors.outlineVariant,
  error: (s) => s.colors.error,
  scrim: (s) => s.colors.scrim,
  'card-bg': (s) => s.cardBg,
  'card-border': (s) => s.cardBorder,
  'sheet-bg': (s) => s.decor.sheetBg,
  'badge-bg': (s) => s.badgeBg,
  'badge-text': (s) => s.badgeText,
  'badge-border': (s) => s.badgeBorder,
  'pill-active-bg': (s) => s.pillActiveBg,
  'pill-active-text': (s) => s.pillActiveText,
  'pill-inactive-bg': (s) => s.pillInactiveBg,
  'pill-inactive-text': (s) => s.pillInactiveText,
  'pill-inactive-border': (s) => s.pillInactiveBorder,
  'icon-button-bg': (s) => s.iconButtonBg,
  'icon-button-tint': (s) => s.iconButtonTint,
  'icon-button-border': (s) => s.iconButtonBorder,
  'nav-bg': (s) => s.navBg,
  'nav-border': (s) => s.navBorder,
  'nav-active-bg': (s) => s.navActiveBg,
  'nav-active-tint': (s) => s.navActiveTint,
  'nav-inactive-tint': (s) => s.navInactiveTint,
  'chorus-bg': (s) => s.chorusBg,
  'chorus-border': (s) => s.chorusBorder,
  'chorus-bar-start': (s) => s.chorusBarStart,
  'chorus-bar-end': (s) => s.chorusBarEnd,
  'hero-start': (s) => s.heroStart,
  'hero-end': (s) => s.heroEnd,
  'hero-border': (s) => s.heroBorder,
  'hero-title': (s) => s.heroTitle,
  'hero-subtitle': (s) => s.heroSubtitle,
  'hero-arrow-bg': (s) => s.heroArrowBg,
  'hero-arrow-tint': (s) => s.heroArrowTint,
  heart: (s) => s.heartColor,
};
// The canvas behind every screen (Android AmbientStyleBackdrop): fixed orbs per backdrop kind,
// each a radial gradient [colour, x %, y %, radius as % of the width], over a base.
type Orb = [string, number, number, number];
const backdrops: Record<string, (s: Spec) => [Orb[], string]> = {
  LIQUID_MESH: (s) => [s.decor.meshOrbs.map((c, i) => [c, ...([[14, 8, 65], [88, 24, 60], [20, 62, 58], [82, 86, 62]] as const)[i]!] as Orb),
    `linear-gradient(${s.decor.meshBase.map(cssColor).join(',')})`],
  SPATIAL_AURORA: () => [[['#AA0284C7', 18, 12, 70], ['#997C3AED', 88, 36, 65], ['#8006B6D4', 22, 82, 65]], '#FF040814'],
  LINEAR_AURA: (s) => [[[s.decor.auraGlow, 50, 0, 95]], s.canvasBg],
  SPOTIFY_WASH: () => [[], 'linear-gradient(rgba(14, 79, 85, 1),rgba(18, 39, 41, 1) 28%,rgba(18, 18, 18, 1) 55%)'],
  SWISS_DOTS: () => [[], 'radial-gradient(circle at 16px 16px,rgba(17, 17, 17, 0.094) 1px,rgba(17, 17, 17, 0) 1.5px) 0 0/16px 16px,#FFF6F6F3'],
  AMOLED_GLOW: () => [[['#3300F5A0', 50, 0, 85]], '#FF000000'],
  AURA_PASTEL: () => [[['#88C084FC', 15, 12, 65], ['#80FDBA74', 85, 40, 62]], 'linear-gradient(rgba(245, 233, 255, 1),rgba(255, 241, 230, 1),rgba(253, 242, 248, 1))'],
  SAKURA_GLASS: () => [[['#88F472B6', 82, 10, 65], ['#70FB7185', 18, 72, 62]], 'linear-gradient(rgba(255, 228, 236, 1),rgba(255, 241, 245, 1),rgba(252, 231, 243, 1))'],
  EMBER_AURORA: () => [[['#66EA580C', 20, 8, 75], ['#55E11D48', 85, 75, 70]], '#FF150E0C'],
  SYNTHWAVE_NEON: () => [[['#77EC4899', 82, 14, 68], ['#6622D3EE', 16, 78, 68]], '#FF0B0719'],
  CHROME_Y2K: () => [[], 'linear-gradient(rgba(220, 228, 238, 1),rgba(241, 245, 249, 1),rgba(213, 223, 236, 1))'],
};
const rgb = (argb: string): string => [3, 5, 7].map((i) => parseInt(argb.slice(i, i + 2), 16)).join(', ');
const base = (value: string): string => (value.startsWith('#') ? cssColor(value) : value.replace(/#[0-9A-F]{8}/g, cssColor));
function backdrop(s: Spec): string {
  const [orbs, under] = backdrops[s.backdropKind]?.(s) ?? [[], s.canvasBg];
  return [...orbs.map(([c, x, y, r]) => `radial-gradient(circle ${r}vw at ${x}% ${y}%,${cssColor(c)},rgba(${rgb(c)}, 0))`), base(under)].join(',');
}
// A glass surface: the frosted fill under the sheen, blurred where it floats over content; other
// surfaces keep their card fill. The 1px rim is the card border, lit from the top.
const glass = (s: Spec): boolean => s.surfaceKind === 'GLASS';
function shadow(s: Spec): string {
  if (s.brutalShadow) return `3.5px 3.5px 0 ${cssColor(s.brutalShadow)}`;
  if (s.surfaceKind === 'CLAY') return s.isDark ? '-3px -3px 6px rgba(255, 255, 255, 0.133),3px 3px 6px rgba(0, 0, 0, 0.502)' : '-3px -3px 6px rgba(255, 255, 255, 0.851),3px 3px 6px rgba(100, 116, 139, 0.212)';
  if (glass(s)) return `0 8px 24px ${cssColor(s.decor.collapsedShadow)},inset 0 1px 0 ${cssColor(s.decor.specularRim[0]!)}`;
  return s.cardElevation > 0 ? '0 1px 3px rgba(0, 0, 0, 0.08),0 4px 12px rgba(0, 0, 0, 0.06)' : 'none';
}
// Shapes from the Android shape table: round ends, a corner radius, or (chamfers) a near-square corner.
export type Shape = { kind: string; radiusPercent?: number; topStartDp?: number };
export type Shapes = Partial<Record<'track' | 'segment' | 'searchField' | 'fab' | 'circleButton' | 'dockItem' | 'settingsTile' | 'chip' | 'dock', Shape>>;
const shapeRadius = (shape: Shape, pill = 999): string => (shape.radiusPercent ? `${pill}px` : shape.kind === 'cut' ? '2px' : `${shape.topStartDp}px`);
const lengths: Record<string, (spec: Spec) => number> = {
  'radius-card': (s) => s.cardRadius,
  'radius-hero': (s) => s.heroRadius,
  'radius-badge': (s) => s.badgeRadius,
  'card-border-width': (s) => s.cardBorderWidth,
};

// The style rule's declarations for a spec; shapes left out are left to the style's own rule.
export function declarations(spec: Spec, shapes: Shapes): string {
  const badge = readerBadgeColors(spec.canvasBg, spec.colors.primary, spec.colors.onSurface, spec.isDark);
  const splitBadge = readerSplitBadgeColors(spec.canvasBg, spec.cardBg, spec.colors.primary, spec.colors.onSurface, spec.isDark);
  const cut = spec.surfaceKind === 'CYBER_CUT', dock = dockButtons(spec);
  const radius = cut ? 0 : spec.surfaceKind === 'SWISS_GRID' ? 3 : spec.surfaceKind === 'BRUTAL' ? 5 : 9999;
  return [
    `color-scheme:${spec.isDark ? 'dark' : 'light'}`,
    `--reader-verse-fill:${badge.fill}`,
    `--reader-verse-ink:${badge.ink}`,
    `--reader-split-badge-fill:${splitBadge.fill}`,
    `--reader-split-badge-ink:${splitBadge.ink}`,
    `--reader-verse-frame:${spec.badgeBorder ? cssColor(spec.badgeBorder) : 'transparent'}`,
    `--reader-verse-frame-width:${spec.badgeBorder ? 1 : 0}px`,
    `--reader-verse-radius:${radius}px`,
    `--reader-verse-font:${spec.badgeMonospace ? 'monospace' : 'inherit'}`,
    `--reader-verse-clip:${cut ? 'polygon(5px 0,calc(100% - 5px) 0,100% 5px,100% calc(100% - 5px),calc(100% - 5px) 100%,5px 100%,0 calc(100% - 5px),0 5px)' : 'none'}`,
    `--reader-verse-inner-cut:${spec.badgeBorder ? 4.414214 : 5}px`,
    `--kl-page-base:${cssColor(spec.canvasBg)}`,
    `--kl-apple-glow-top:rgba(${[3, 5, 7].map((i) => parseInt(spec.colors.primary.slice(i, i + 2), 16)).join(', ')}, ${spec.isDark ? 0.22 : 0.14})`,
    `--kl-apple-glow-bottom:rgba(168, 85, 247, ${spec.isDark ? 0.18 : 0.1})`,
    ...Object.entries(colours).map(([name, value]) => {
      const colour = value(spec);
      return `--kl-${name}:${colour === null ? 'transparent' : cssColor(colour)}`;
    }),
    ...Object.entries(lengths).map(([name, value]) => `--kl-${name}:${value(spec)}px`),
    `--kl-backdrop:${backdrop(spec)}`,
    `--kl-glass:${glass(spec) ? `linear-gradient(${spec.decor.sheen.map(cssColor).join(',')}),` : ''}${cssColor(spec.cardBg)}`,
    `--kl-blur:${glass(spec) ? `blur(${spec.glassBlurRadius}px) saturate(160%)` : 'none'}`,
    `--kl-shadow:${shadow(spec)}`,
    `--kl-hairline:rgba(${rgb(spec.colors.onSurface)}, ${spec.isDark ? 0.14 : 0.1})`,
    `--kl-accent-soft:rgba(${rgb(spec.colors.primary)}, ${spec.isDark ? 0.18 : 0.1})`,
    `--kl-accent-ring:rgba(${rgb(spec.colors.primary)}, 0.55)`,
    `--kl-accent-rgb:${rgb(spec.colors.primary)}`,
    // The reader dock's buttons (W-138): side discs, the Squircle and Studio fills, the orb's rim.
    `--kl-neighbour:rgba(255, 255, 255, ${spec.isDark ? 0.1 : 0.85})`,
    `--kl-neighbour-edge:${dock.edge ? cssColor(hex(dock.edge)) : 'transparent'}`,
    `--kl-squircle:${cssColor(hex(dock.squircle))}`,
    `--kl-studio:${spec.isDark ? 'rgba(30, 41, 59, 1)' : 'rgba(15, 23, 42, 1)'}`,
    `--kl-orb-rim:rgba(255, 255, 255, ${spec.isDark ? 0.55 : 0.95})`,
    `--kl-dock-ink:${spec.isDark ? 'rgba(248, 250, 252, 1)' : 'rgba(15, 23, 42, 1)'}`,
    ...([['track', 'track'], ['segment', 'segment'], ['field', 'searchField'], ['fab', 'fab'], ['circle', 'circleButton'], ['dock-item', 'dockItem'], ['tile', 'settingsTile'], ['chip', 'chip']] as const)
      .flatMap(([name, shape]) => (shapes[shape] ? [`--kl-radius-${name}:${shapeRadius(shapes[shape])}`] : [])),
    // The tab dock floats as a pill above the home indicator, or (flat editorial) spans the foot.
    ...(spec.dockKind === 'FLAT_EDITORIAL'
      ? ['--kl-radius-dock:0px', '--kl-dock-margin:0px', '--kl-dock-lift:0px', '--kl-dock-foot:env(safe-area-inset-bottom)', `--kl-dock-edge:${spec.cardBorderWidth}px 0 0`]
      : [`--kl-radius-dock:${shapes.dock!.topStartDp! >= 28 ? '999px' : shapeRadius(shapes.dock!)}`,
        '--kl-dock-margin:24px', '--kl-dock-lift:calc(env(safe-area-inset-bottom) + 8px)', '--kl-dock-foot:0px', `--kl-dock-edge:${spec.cardBorderWidth}px`]),
  ].join(';');
}

// The plain :root rule is Android's default style, for a missing or unknown stored name.
export function themeCss(): string {
  const rule = (style: UiStyle) => declarations(styleTokens[style].spec, styleTokens[style].shapes);
  return [`:root{${rule('LIQUID_GLASS')}}`,
    // data-preview draws the same style on one element: a card on the Theme screen.
    ...UI_STYLES.map((style) => `:root[data-style="${style}"],[data-preview="${style}"]{${rule(style)}}`)].join('\n');
}

// What a customized look starts from (virtual:kl-specs, W-138): each style's spec without the
// fields the web never draws, and its dock shape.
const UNDRAWN = ['style', 'badgeKind', 'accentDot', 'controlOutline', 'switchOffTrack', 'numberBadgeOverride'];
const COLOURS = ['primary', 'onPrimary', 'surface', 'surfaceContainer', 'onSurface', 'onSurfaceVariant', 'outline', 'outlineVariant', 'error', 'scrim'];
const DECOR = ['sheetBg', 'sheen', 'specularRim', 'collapsedShadow', 'auraGlow', 'meshBase', 'meshOrbs'];
const only = (value: object, keys: string[]) => Object.fromEntries(Object.entries(value).filter(([key]) => keys.includes(key)));
export function runtimeSpecs(): string {
  return `export default ${JSON.stringify(Object.fromEntries(UI_STYLES.map((style) => {
    const { spec, shapes } = styleTokens[style];
    const kept = Object.fromEntries(Object.entries(spec).filter(([key]) => !UNDRAWN.includes(key)));
    // Glass draws the sheen and rim, the mesh and aura backdrops their glows; a Glass card on another
    // style takes its decor from the palette (paletteDecor).
    const decor = DECOR.filter((key) => (key !== 'sheen' && key !== 'specularRim') || spec.surfaceKind === 'GLASS')
      .filter((key) => (key !== 'meshBase' && key !== 'meshOrbs') || spec.backdropKind === 'LIQUID_MESH')
      .filter((key) => key !== 'auraGlow' || spec.backdropKind === 'LINEAR_AURA');
    return [style, { ...kept, colors: only(spec.colors, COLOURS), decor: only(spec.decor, decor), dock: { kind: shapes.dock.kind, topStartDp: shapes.dock.topStartDp } }];
  })))};`;
}
