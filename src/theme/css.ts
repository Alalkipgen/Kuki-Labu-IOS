// Theme CSS: one rule per Android style, from the generated tokens (docs/DESIGN.md §3). The build
// serves it as virtual:kl-themes.css; <html data-style> picks a rule.
import { readerBadgeColors, readerSplitBadgeColors } from '../models/readerBadge.ts';
import { styleTokens } from './tokens.gen.ts';
import { cssColor, UI_STYLES, type UiStyle } from './tokens.ts';

type Spec = (typeof styleTokens)[UiStyle]['spec'];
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
const lengths: Record<string, (spec: Spec) => number> = {
  'radius-card': (s) => s.cardRadius,
  'radius-hero': (s) => s.heroRadius,
  'radius-badge': (s) => s.badgeRadius,
  'card-border-width': (s) => s.cardBorderWidth,
};

function declarations(style: UiStyle): string {
  const spec = styleTokens[style].spec;
  const badge = readerBadgeColors(spec.canvasBg, spec.colors.primary, spec.colors.onSurface, spec.isDark);
  const splitBadge = readerSplitBadgeColors(spec.canvasBg, spec.cardBg, spec.colors.primary, spec.colors.onSurface, spec.isDark);
  const cut = spec.surfaceKind === 'CYBER_CUT';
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
  ].join(';');
}

// The plain :root rule is Android's default style, for a missing or unknown stored name.
export function themeCss(): string {
  return [`:root{${declarations('LIQUID_GLASS')}}`,
    // data-preview draws the same style on one element: a card on the Theme screen.
    ...UI_STYLES.map((style) => `:root[data-style="${style}"],[data-preview="${style}"]{${declarations(style)}}`)].join('\n');
}
