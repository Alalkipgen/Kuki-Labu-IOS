// Share card: Android LyricCardLayout numbers, colours and fit rules, in pixels on the 1080-wide image (W-120).
import { groupParts, parse } from '../../domain/repeatMarks.ts';

export const CARD = Object.freeze({
  sidePad: 96, badge: 132, badgeRadius: 32, badgeGap: 36, titlePx: 54, titleLine: 1.16, subtitlePx: 30, subtitleGap: 16,
  bodyTopGap: 64, bodyBottomGap: 56, lyricLine: 1.24, indent: 52, minPx: 34, stepPx: 2, accentBar: 9, footerTop: 50,
  divider: 3, pillHeight: 88, pillPx: 36, wordmarkPx: 28, wordmarkAlpha: 0.55, repeatWidth: 1.45, repeatHeight: 1,
  repeatText: 0.75, groupBar: 6, groupBarGap: 18,
});

export const ASPECTS = Object.freeze({
  PORTRAIT: { width: 1080, height: 1350, short: '4:5', name: 'lyric_card_post', padTop: 130, padBottom: 110, startPx: 66 },
  STORY: { width: 1080, height: 1920, short: '9:16', name: 'lyric_card_story', padTop: 230, padBottom: 190, startPx: 76 },
  SQUARE: { width: 1080, height: 1080, short: '1:1', name: 'lyric_card_square', padTop: 96, padBottom: 88, startPx: 58 },
} as const);
export type Aspect = keyof typeof ASPECTS;

const style = (name: string, start: string, end: string, text: string, accent: string, glow: string, glowAlpha = 0x44 / 255) =>
  ({ name, start, end, text, accent, glow, glowAlpha });
export const STYLES = Object.freeze({
  SPOTIFY_OCEAN: style('lyric_card_colour_ocean', '#1b5682', '#0c2d48', '#ffffff', '#7dd3fc', '#38bdf8'),
  MIDNIGHT: style('lyric_card_colour_midnight', '#1e1b4b', '#0f172a', '#f8fafc', '#a5b4fc', '#6366f1'),
  FOREST: style('lyric_card_colour_emerald', '#065f46', '#0b221b', '#ecfdf5', '#34d399', '#10b981'),
  SUNSET: style('lyric_card_colour_sunset', '#9a3412', '#ea580c', '#fff7ed', '#fde68a', '#fb923c'),
  SAKURA_ROSE: style('lyric_card_colour_rose', '#9d174d', '#4c0519', '#fff1f2', '#fbcfe8', '#f472b6'),
  ROYAL_GOLD: style('lyric_card_colour_velvet', '#3b1d5a', '#160b24', '#fefce8', '#facc15', '#eab308'),
  PAPER: style('lyric_card_colour_parchment', '#faf6ee', '#efe6d5', '#1f1a14', '#9a3412', '#d97706', 0x33 / 255),
  OBSIDIAN_NEON: style('lyric_card_colour_neon', '#090d16', '#111827', '#f8fafc', '#22d3ee', '#22d3ee'),
});
export type CardStyle = keyof typeof STYLES;

export const storedStyle = (name: string | null): CardStyle => name !== null && Object.hasOwn(STYLES, name) ? name as CardStyle : 'SPOTIFY_OCEAN';
export const storedAspect = (name: string | null): Aspect => name !== null && Object.hasOwn(ASPECTS, name) ? name as Aspect : 'PORTRAIT';
export const badgeTextPx = (label: string): number => label.length > 3 ? 42 : 50;

export function fitLyricPx(start: number, fits: (px: number) => boolean): number {
  let px = start;
  while (px > CARD.minPx && !fits(px)) px -= CARD.stepPx;
  return Math.max(px, CARD.minPx);
}

export interface CardLine { text: string; badges: [number, number][]; group: ReturnType<typeof groupParts>[number] }

// A repeat mark becomes its badge label after a no-break space; the badge's place is recorded.
export function cardLines(lines: string[], badge: (times: number) => string): CardLine[] {
  const parts = groupParts(lines);
  return lines.map((line, i) => {
    const read = parse(line);
    let text = '';
    const badges: [number, number][] = [];
    const pill = (times: number) => { text += '\u00a0'; const label = badge(times); badges.push([text.length, text.length + label.length]); text += label; };
    for (const piece of read.pieces) { if (piece.type === 'words') text += piece.text; else pill(piece.times); }
    if (read.groupTimes !== null) pill(read.groupTimes);
    return { text, badges, group: parts[i]! };
  });
}

export const subtitle = (bookTitle: string | null, section: string): string =>
  [bookTitle, section].filter((part): part is string => !!part?.trim()).join(' · ').toUpperCase();
