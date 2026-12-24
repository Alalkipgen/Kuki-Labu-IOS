// Android's UiVariantResolver on the web (W-138): the Customizer's choices drawn over a style's spec
// with Android's contrast rules. Colours follow Compose: 8-bit sRGB, composited in sRGB, blended in
// Oklab (`lerp`), luminance from the sRGB transfer curve.
import type { UiVariantOverrides } from '../domain/uiVariants.ts';
import type { ThemeSpec } from './css.ts';

type C = readonly [number, number, number, number];
const q = (v: number): number => Math.floor(Math.min(1, Math.max(0, v)) * 255 + 0.5) / 255;
const rgba = (r: number, g: number, b: number, a: number): C => [q(r), q(g), q(b), q(a)];
export const parse = (argb: string): C => {
  const n = [1, 3, 5, 7].map((i) => parseInt(argb.slice(i, i + 2), 16) / 255);
  return [n[1]!, n[2]!, n[3]!, n[0]!];
};
export const hex = (c: C): string => `#${[c[3], c[0], c[1], c[2]].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
export const WHITE: C = [1, 1, 1, 1], BLACK: C = [0, 0, 0, 1];
export const alpha = (c: C, a: number): C => rgba(c[0], c[1], c[2], a);
const same = (a: C, b: C): boolean => a.every((v, i) => v === b[i]);

export function over(top: C, base: C): C {
  const a = top[3] + base[3] * (1 - top[3]);
  const mix = (i: number) => (a ? (top[i]! * top[3] + base[i]! * base[3] * (1 - top[3])) / a : 0);
  return rgba(mix(0), mix(1), mix(2), a);
}
const linear = (v: number): number => (v >= 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
const encode = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const luminance = (c: C): number => Math.min(1, 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]));
export function contrast(a: C, b: C): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function oklab(c: C): number[] {
  const [r, g, b] = [linear(c[0]), linear(c[1]), linear(c[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function lerp(from: C, to: C, t: number): C {
  const [a, b] = [oklab(from), oklab(to)];
  const [L, A, B] = a.map((v, i) => v + (b[i]! - v) * t) as [number, number, number];
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return rgba(encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    encode(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s), from[3] + (to[3] - from[3]) * t);
}

const best = (bg: C): C => (contrast(BLACK, bg) >= contrast(WHITE, bg) ? BLACK : WHITE);
const reads = (c: C, a: C, b: C, min: number) => contrast(c, a) >= min && contrast(c, b) >= min;
// Toward light or dark until `preferred` reads at `min` on both surfaces (accessibleAgainst).
export function readable(preferred: C, a: C, b: C, fallback: C, min = 4.5): C {
  if (reads(preferred, a, b, min)) return preferred;
  const first = (luminance(a) + luminance(b)) / 2 < 0.35 ? WHITE : BLACK;
  for (const toward of [first, first === WHITE ? BLACK : WHITE]) {
    for (let step = 1; step <= 100; step++) {
      const candidate = lerp(preferred, toward, step / 100);
      if (reads(candidate, a, b, min)) return candidate;
    }
  }
  if (reads(fallback, a, b, min)) return fallback;
  return Math.min(contrast(BLACK, a), contrast(BLACK, b)) >= Math.min(contrast(WHITE, a), contrast(WHITE, b)) ? BLACK : WHITE;
}

export const ACCENTS: Record<string, string> = { BLUE: '#FF1D4ED8', TEAL: '#FF0D9488', VIOLET: '#FF7C3AED', CORAL: '#FFEA4C59',
  GOLD: '#FFD97706', EMERALD: '#FF10B981', ROSE: '#FFE11D48', CYAN: '#FF0284C7', MONO: '#FF18181B' };
export const CORNERS: Record<string, number> = { SHARP: 4, SOFT: 16, PILL: 24 };
export const BORDERS: Record<string, number> = { NONE: 0, HAIRLINE: 0.75, BOLD: 2.25 };
const soft = (accent: C, dark: boolean): C => alpha(accent, dark ? 0.22 : 0.14);
const isInk = (c: C): boolean => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 0.1;

function projectedCard(candidate: C, s: ThemeSpec, card: string | null): C {
  const dark = s.isDark;
  switch (card) {
    case 'GLASS': return parse(dark ? '#66122242' : '#88FFFFFF');
    case 'CLAY': return parse(dark ? '#FF1A2233' : '#FFEFF4FA');
    case 'BRUTAL': return dark ? parse('#FF18181B') : WHITE;
    case 'GRADIENT_GLOW': return alpha(candidate, dark ? 0.16 : 0.08);
    case 'EDITORIAL_FLAT': return parse(s.canvasBg);
    case 'STANDARD': return dark ? parse(s.colors.surfaceContainer) : WHITE;
    case 'CYBER_CUT': return parse(dark ? '#FF0A1210' : '#FFF6FBF9');
    default: return parse(s.cardBg);
  }
}

// The chosen accent, shaded only as far as it must to read on the page, a card, its own soft tint and
// the dock (accessibleAccent).
export function accessibleAccent(accent: C, s: ThemeSpec, card: string | null): C {
  const canvas = parse(s.canvasBg), nav = over(parse(s.navBg), canvas), chorus = over(parse(s.chorusBg), canvas);
  const toward = luminance(canvas) < 0.35 ? WHITE : BLACK;
  for (const strict of [true, false]) {
    for (let step = 0; step <= 100; step++) {
      const c = step ? lerp(accent, toward, step / 100) : accent;
      const cardFill = over(projectedCard(c, s, card), canvas), tint = soft(c, s.isDark);
      if (reads(c, canvas, cardFill, 4.5) && contrast(c, over(tint, cardFill)) >= 4.5
        && (!strict || (contrast(c, over(tint, nav)) >= 4.5 && contrast(c, chorus) >= 4.5))) return c;
    }
  }
  return toward;
}

function chorusFill(accent: C, s: ThemeSpec, card: string | null): C {
  const canvas = parse(s.canvasBg), fill = projectedCard(accent, s, card), ink = parse(s.colors.onSurface);
  const backdrops = [canvas, over(fill, canvas)];
  for (let a = soft(accent, s.isDark)[3]; a > 0; a -= 0.02) {
    const tinted = over(alpha(accent, a), fill);
    if (backdrops.every((b) => { const surface = over(tinted, b); return contrast(ink, surface) >= 7 && contrast(accent, surface) >= 4.5; })) return tinted;
  }
  return fill;
}

function brandHero(s: ThemeSpec): boolean {
  const start = parse(s.heroStart);
  if (s.heroTitle !== '#FFFFFFFF' || start[3] < 0.99 || parse(s.heroEnd)[3] < 0.99) return false;
  return Math.max(start[0], start[1], start[2]) - Math.min(start[0], start[1], start[2]) >= 0.18;
}

function withAccent(s: ThemeSpec, o: UiVariantOverrides): ThemeSpec {
  const card = o.cardStyle as string | null, chosen = o.accentColor !== null;
  const requested = chosen ? parse(ACCENTS[o.accentColor as string]!) : card ? parse(s.colors.primary) : null;
  if (!requested) return s;
  const accent = accessibleAccent(requested, s, card);
  if (!chosen && same(accent, requested)) return s;
  const onAccent = best(accent), tint = soft(accent, s.isDark), softBorder = alpha(accent, s.isDark ? 0.45 : 0.3);
  const canvas = parse(s.canvasBg), ink = parse(s.colors.onSurface), brand = chosen && brandHero(s);
  const startR = brand ? accent : parse(s.heroStart);
  const endR = brand ? lerp(accent, same(onAccent, WHITE) ? BLACK : WHITE, 0.22) : parse(s.heroEnd);
  const titleR = brand ? onAccent : parse(s.heroTitle);
  const heroStart = over(startR, canvas), heroEnd = over(endR, canvas);
  let arrow = accent;
  if (brand || contrast(accent, heroEnd) < 1.8) {
    const frosted = alpha(titleR, 0.2), fe = over(frosted, heroEnd), fg = best(fe);
    arrow = reads(fg, over(frosted, heroStart), fe, 4.5) ? frosted : titleR;
  }
  const iconSurface = over(parse(s.iconButtonBg), canvas), primary = parse(s.colors.primary);
  const iconFollows = s.isDark || (s.iconButtonTint === s.colors.primary && !isInk(primary));
  const navSurface = over(parse(s.navBg), canvas);
  const projected = over(projectedCard(accent, s, card), canvas);
  const clearBadge = s.badgeBg === '#00000000';
  return {
    ...s,
    colors: { ...s.colors, primary: hex(accent), onPrimary: hex(onAccent) },
    chorusBg: chosen ? hex(chorusFill(accent, s, card)) : s.chorusBg,
    pillActiveBg: hex(accent), pillActiveText: hex(onAccent),
    heroStart: hex(startR), heroEnd: hex(endR), heroTitle: hex(titleR), heroArrowBg: hex(arrow), heroArrowTint: hex(best(over(arrow, heroEnd))),
    heroSubtitle: hex(readable(brand ? lerp(titleR, accent, 0.14) : accent, heroStart, heroEnd, titleR)),
    badgeBg: clearBadge ? s.badgeBg : hex(tint),
    badgeText: hex(readable(accent, clearBadge ? projected : over(tint, projected), projected, ink)),
    badgeBorder: s.badgeBorder === null ? null : hex(softBorder),
    navActiveBg: hex(tint), navActiveTint: hex(readable(accent, over(tint, navSurface), navSurface, ink)),
    chorusBarStart: hex(accent), chorusBarEnd: hex(alpha(accent, 0.72)), chorusBorder: hex(softBorder),
    iconButtonTint: iconFollows ? hex(readable(accent, iconSurface, iconSurface, ink)) : s.iconButtonTint,
  };
}

// DecorColors.fromPalette over the standard light or dark set: glass in a palette's own colours.
function paletteDecor(s: ThemeSpec): ThemeSpec['decor'] {
  const ground = alpha(parse(s.canvasBg), 1), accent = parse(s.colors.primary), h = (list: C[]) => list.map(hex);
  if (s.isDark) {
    const light = over(lerp(accent, WHITE, 0.6), ground);
    return { sheetBg: hex(lerp(ground, WHITE, 0.08)), sheen: ['#28FFFFFF', '#08FFFFFF', '#14000000'], collapsedShadow: '#4D000000', auraGlow: s.decor.auraGlow,
      specularRim: h([alpha(light, 0.8), alpha(accent, 0.13), alpha(accent, 0.47)]),
      meshBase: h([ground, lerp(ground, BLACK, 0.15), ground, lerp(ground, BLACK, 0.1)]),
      meshOrbs: h([alpha(accent, 0.35), alpha(lerp(accent, WHITE, 0.2), 0.25), alpha(accent, 0.2), alpha(lerp(accent, ground, 0.3), 0.3)]) };
  }
  return { sheetBg: hex(lerp(ground, WHITE, 0.5)), sheen: ['#70FFFFFF', '#20FFFFFF', '#08FFFFFF'], collapsedShadow: '#1A14204F', auraGlow: s.decor.auraGlow,
    specularRim: ['#F5FFFFFF', '#33FFFFFF', '#AAFFFFFF'],
    meshBase: h([lerp(ground, WHITE, 0.3), lerp(ground, WHITE, 0.5), lerp(ground, WHITE, 0.15), ground]),
    meshOrbs: h([alpha(lerp(accent, WHITE, 0.35), 0.6), alpha(accent, 0.4), alpha(lerp(accent, WHITE, 0.55), 0.5), alpha(lerp(accent, WHITE, 0.2), 0.35)]) };
}

// withReadableMesh: each glow fades until body text keeps 7:1 and secondary text 4.5:1 on the glass over it.
function readableMesh(s: ThemeSpec): ThemeSpec {
  const ink = parse(s.colors.onSurface), meta = parse(s.colors.onSurfaceVariant), tint = parse(s.glassTint), sheen = s.decor.sheen.map(parse);
  const ok = (under: C) => {
    const frosted = over(tint, under);
    return [frosted, ...sheen.map((stop) => over(stop, frosted))].every((g) => contrast(over(ink, g), g) >= 7 && contrast(over(meta, g), g) >= 4.5);
  };
  const bases = s.decor.meshBase.map(parse);
  const meshOrbs = s.decor.meshOrbs.map((orb) => {
    let glow = parse(orb);
    while (glow[3] > 0 && !bases.every((b) => ok(over(glow, b)))) glow = alpha(glow, Math.max(0, glow[3] - 1 / 255));
    return hex(glow);
  });
  return { ...s, decor: { ...s.decor, meshOrbs } };
}

function withCard(s: ThemeSpec, card: string): ThemeSpec {
  const dark = s.isDark, primary = parse(s.colors.primary), plain = { ...s, brutalShadow: null };
  switch (card) {
    case 'GLASS': {
      if (s.surfaceKind === 'GLASS') return { ...plain, cardBorderWidth: 1.25 };
      const cardBg = parse(s.cardBg);
      return readableMesh({ ...plain, surfaceKind: 'GLASS', cardBorderWidth: 1.25,
        cardBg: dark ? hex(alpha(cardBg, 0.4)) : '#88FFFFFF', cardBorder: dark ? hex(alpha(primary, 0.4)) : '#E6FFFFFF',
        glassTint: hex(alpha(cardBg, Math.min(0.8, Math.max(0.47, cardBg[3])))), decor: paletteDecor(s),
        backdropKind: s.backdropKind === 'SOLID' ? 'LIQUID_MESH' : s.backdropKind });
    }
    case 'CLAY': return { ...plain, surfaceKind: 'CLAY', cardBg: dark ? '#FF1A2233' : '#FFEFF4FA', cardBorder: dark ? '#33FFFFFF' : '#CCFFFFFF', cardBorderWidth: 1 };
    case 'BRUTAL': return { ...s, surfaceKind: 'BRUTAL', cardBg: dark ? '#FF18181B' : '#FFFFFFFF', cardBorder: dark ? s.colors.primary : '#FF111111',
      cardBorderWidth: 2.25, brutalShadow: dark ? hex(alpha(primary, 0.75)) : '#FF111111' };
    case 'GRADIENT_GLOW': return { ...plain, surfaceKind: 'LINEAR_SHEEN', cardBg: hex(alpha(primary, dark ? 0.16 : 0.08)),
      cardBorder: hex(alpha(primary, dark ? 0.55 : 0.35)), cardBorderWidth: 1.35, cardRadius: 20 };
    case 'EDITORIAL_FLAT': return { ...plain, surfaceKind: 'EDITORIAL_FLAT', cardBg: s.canvasBg, cardBorder: dark ? '#FF2B303A' : '#FFD8D0C4', cardBorderWidth: 0.75 };
    case 'STANDARD': return { ...plain, surfaceKind: 'STANDARD', cardBg: dark ? s.colors.surfaceContainer : '#FFFFFFFF', cardBorder: s.colors.outlineVariant, cardBorderWidth: 1 };
    default: return { ...plain, surfaceKind: 'CYBER_CUT', cardBg: dark ? '#FF0A1210' : '#FFF6FBF9', cardBorder: hex(alpha(primary, 0.65)), cardBorderWidth: 1.25 };
  }
}

// A border that reads 3:1 on the page and on each card fill (visibleBoundaryColor).
export function boundary(s: ThemeSpec, preferred: C, fills: C[] = s.surfaceKind === 'GLASS' ? [parse(s.cardBg), parse(s.glassTint)] : [parse(s.cardBg)]): C {
  const canvas = parse(s.canvasBg), surfaces = fills.map((f) => over(f, canvas));
  const ok = (c: C) => surfaces.every((surface) => { const stroke = over(c, surface); return contrast(stroke, surface) >= 3 && contrast(stroke, canvas) >= 3; });
  if (ok(preferred)) return preferred;
  const ink = over(parse(s.colors.onSurface), canvas), start = over(preferred, surfaces[0]!);
  for (let step = 1; step <= 100; step++) { const c = lerp(start, ink, step / 100); if (ok(c)) return c; }
  return ink;
}

// applyVariantOverrides: the accent first, then the card, border, corners, blur, badge and dock.
export function resolveSpec(base: ThemeSpec, o: UiVariantOverrides): ThemeSpec {
  let s = withAccent(base, o);
  const card = o.cardStyle as string | null;
  if (card) {
    s = withCard(s, card);
    const canvas = parse(s.canvasBg), cardFill = over(parse(s.cardBg), canvas), meta = parse(s.colors.onSurfaceVariant);
    if (contrast(meta, canvas) < 4.5 || contrast(meta, cardFill) < 4.5) {
      const toward = luminance(canvas) < 0.35 ? WHITE : BLACK;
      let fixed = toward;
      for (let step = 0; step <= 100; step++) { const c = lerp(meta, toward, step / 100); if (reads(c, canvas, cardFill, 4.5)) { fixed = c; break; } }
      s = { ...s, colors: { ...s.colors, onSurfaceVariant: hex(fixed) } };
    }
    const badgeSurface = over(parse(s.badgeBg), cardFill);
    if (contrast(parse(s.badgeText), badgeSurface) < 4.5) s = { ...s, badgeText: hex(readable(parse(s.badgeText), badgeSurface, badgeSurface, parse(s.colors.onSurface))) };
  }
  const weight = o.cardBorderWeight as string | null;
  if (weight) {
    const width = BORDERS[weight]!, border = parse(s.cardBorder);
    s = { ...s, cardBorderWidth: width, cardBorder: width ? hex(boundary(s, border[3] > 0 ? border : parse(s.colors.outlineVariant))) : '#00000000' };
  }
  const corner = o.cornerRadius as string | null;
  if (corner) { const r = CORNERS[corner]!; s = { ...s, cardRadius: r, heroRadius: r + 2, badgeRadius: Math.max(3, Math.floor(r / 2)) }; }
  if (o.glassBlurDp !== null) s = { ...s, glassBlurRadius: Math.min(32, Math.max(8, o.glassBlurDp as number)) };
  const dock = o.dockStyle as string | null;
  if (dock && dock !== 'ICON_ONLY') s = { ...s, dockKind: dock };
  return s;
}

// numberBadgeStyle: a chosen badge style's fill, ink, frame and corner, for list numbers.
export function numberBadge(s: ThemeSpec, kind: string): { bg: string; text: string; border: string | null; radius: number; mono: boolean } {
  const primary = parse(s.colors.primary), clear = s.badgeBg === '#00000000', card = over(parse(s.cardBg), parse(s.canvasBg));
  let bg = s.badgeBg, border = s.badgeBorder, radius = s.badgeRadius;
  if (kind === 'PILL_FILLED') { bg = clear ? hex(alpha(primary, s.isDark ? 0.22 : 0.14)) : bg; radius = 12; }
  else if (kind === 'OUTLINE_RING') { bg = '#00000000'; border = s.colors.primary; }
  else if (kind === 'MONOSPACE_TAG') { bg = clear ? hex(alpha(primary, s.isDark ? 0.2 : 0.12)) : bg; border = hex(alpha(primary, 0.45)); radius = 6; }
  else { bg = '#00000000'; border = null; }
  const fill = over(parse(bg), card), text = parse(s.badgeText);
  return { bg, border, radius, mono: kind === 'MONOSPACE_TAG',
    text: contrast(text, fill) >= 4.5 ? s.badgeText : hex(readable(primary, fill, fill, parse(s.colors.onSurface))) };
}

// What a preset draws itself, in the Customizer's words (PresetDefaults); null when none matches.
export function presetChoice(s: ThemeSpec, field: string): string | null {
  switch (field) {
    case 'cardStyle': return ({ GLASS: 'GLASS', CLAY: 'CLAY', BRUTAL: 'BRUTAL', EDITORIAL_FLAT: 'EDITORIAL_FLAT', CYBER_CUT: 'CYBER_CUT', STANDARD: 'STANDARD' } as Record<string, string>)[s.surfaceKind] ?? null;
    case 'cornerRadius': return Object.keys(CORNERS).find((key) => CORNERS[key] === s.cardRadius) ?? null;
    case 'cardBorderWeight': return !s.cardBorderWidth || parse(s.cardBorder)[3] === 0 ? 'NONE' : Object.keys(BORDERS).find((key) => BORDERS[key] === s.cardBorderWidth) ?? null;
    case 'accentColor': return Object.keys(ACCENTS).find((key) => ACCENTS[key] === s.colors.primary) ?? null;
    case 'dockStyle': return s.dockKind === 'FLAT_EDITORIAL' ? 'FLAT_EDITORIAL' : s.dockKind === 'GLASS_PILL' && s.surfaceKind === 'GLASS' ? 'GLASS_PILL'
      : s.dockKind === 'STANDARD_PILL' && s.surfaceKind === 'STANDARD' ? 'STANDARD_PILL' : null;
    default: return null;
  }
}

// The reader dock's side buttons (ReaderDock.kt): a light dock's soft-disc edge, the lowest strength
// of the ink that stands 3:1 from the dock and the disc, and the Squircle fill, the accent deepened
// toward navy until white reads on it.
export function dockButtons(s: ThemeSpec): { edge: C | null; squircle: C } {
  const accent = alpha(parse(s.colors.primary), 1), navy = parse('#FF0F172A');
  let squircle = navy;
  for (let i = 5; i <= 10; i++) { const c = lerp(accent, navy, i / 10); if (contrast(WHITE, c) >= 4.5) { squircle = c; break; } }
  if (s.isDark) return { edge: null, squircle };
  const ink = parse(s.colors.onSurface), dock = over(parse(s.navBg), parse(s.canvasBg)), inside = over(alpha(WHITE, 0.85), dock);
  for (let i = 1; i <= 20; i++) {
    const painted = over(alpha(ink, i / 20), inside);
    if (contrast(painted, dock) >= 3 && contrast(painted, inside) >= 3) return { edge: alpha(ink, i / 20), squircle };
  }
  return { edge: ink, squircle };
}
