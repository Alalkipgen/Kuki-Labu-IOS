import { readerTintCardRgb, type ReaderBackground } from './readerBackground.ts';
import { readerLayoutBackground } from './readerLayoutBackground.ts';

// ReaderPageColors.kt: an accent tint on its backdrop, with a 4.5:1 ink fallback.
type Rgb = [number, number, number];
function rgb(hex: string): Rgb {
  if (!/^#(?:[0-9a-f]{6}|ff[0-9a-f]{6})$/i.test(hex)) throw new RangeError('Expected an opaque RGB color');
  const value = hex.slice(-6);
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as Rgb;
}
function luminance(color: Rgb): number {
  const linear = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
}
function hex(color: Rgb): string {
  return `#${color.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
export function readerBadgeColors(backdrop: string, accent: string, text: string, onDark: boolean): { fill: string; ink: string } {
  const base = rgb(backdrop), ink = rgb(accent), fallback = rgb(text), alpha = onDark ? 0.2 : 0.12;
  const fill = base.map((c, i) => Math.round(c * (1 - alpha) + ink[i]! * alpha)) as Rgb;
  const a = luminance(ink), b = luminance(fill);
  const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return { fill: hex(fill), ink: hex(contrast >= 4.5 ? ink : fallback) };
}

// Null means the current theme supplies the page and badge colors.
export function readerBadgeForPage(layout: string, tint: ReaderBackground | null): { fill: string; ink: string } | null {
  if (!tint && !['SPOTIFY_FULL', 'STAGE_PRO', 'MANUSCRIPT'].includes(layout)) return null;
  const page = readerLayoutBackground(layout, tint);
  if (!page?.canvas || !page.accent || !page.text) return null;
  const backdrop = !tint && layout === 'SPOTIFY_FULL' ? '#172554' : page.canvas;
  const dark = tint ? tint.canvas === '#0F172A' : layout === 'SPOTIFY_FULL' || layout === 'STAGE_PRO';
  return readerBadgeColors(backdrop, page.accent, page.text, dark);
}

// A split card's badge sits on its card fill composited over the page.
export function readerSplitBadgeColors(backdrop: string, card: string, accent: string, text: string, onDark: boolean): { fill: string; ink: string } {
  if (!/^#[0-9a-f]{8}$/i.test(card)) throw new RangeError('Expected an ARGB card color');
  const page = rgb(backdrop), overlay = rgb(`#${card.slice(3)}`), alpha = parseInt(card.slice(1, 3), 16) / 255;
  const composite = page.map((c, i) => Math.round(c * (1 - alpha) + overlay[i]! * alpha)) as Rgb;
  return readerBadgeColors(hex(composite), accent, text, onDark);
}
export function readerSplitBadgeForTint(tint: ReaderBackground | null): { fill: string; ink: string } | null {
  if (!tint) return null;
  return readerBadgeColors(hex(readerTintCardRgb(tint)), tint.accent, tint.text, tint.canvas === '#0F172A');
}
