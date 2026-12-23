// Share card: draws Android's lyric card on a plain canvas (no OffscreenCanvas; iOS 15.4) (W-120).
import { ASPECTS, badgeTextPx, CARD, cardLines, fitLyricPx, STYLES, type Aspect, type CardLine, type CardStyle } from './cardLayout.ts';

export interface CardInput {
  number: number | null; title: string; subtitle: string; solfa: string | null; lines: string[];
  style: CardStyle; aspect: Aspect; badge: (times: number) => string; wordmark: string;
}
const FONT = 'Inter, -apple-system, BlinkMacSystemFont, sans-serif';
const NOTE = 'M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z';
type Ctx = CanvasRenderingContext2D;

export const rgba = (hex: string, alpha: number): string =>
  `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${Math.round(alpha * 1000) / 1000})`;

function font(ctx: Ctx, px: number, spacing = 0): void {
  ctx.font = `bold ${px}px ${FONT}`;
  // Safari before 18 ignores this; the card is then set without extra tracking.
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
}
const width = (ctx: Ctx, text: string): number => ctx.measureText(text).width;
const clusters = (text: string): string[] => text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];

/** Greedy wrap of [start, end) spans at spaces; a word wider than the line breaks between letters. */
export function wrapSpans(text: string, max: number, measure: (start: number, end: number) => number): [number, number][] {
  const rows: [number, number][] = [];
  let start = 0, end = 0;
  for (const match of text.matchAll(/[^ ]+ */g)) {
    const word = match.index + match[0].trimEnd().length;
    if (measure(start, word) <= max) { end = word; continue; }
    if (end > start) { rows.push([start, end]); start = match.index; end = start; }
    if (measure(start, word) <= max) { end = word; continue; }
    let at = start;
    for (const cluster of clusters(text.slice(start, word))) {
      if (at > start && measure(start, at + cluster.length) > max) { rows.push([start, at]); start = at; }
      at += cluster.length;
    }
    end = word;
  }
  if (end > start || !rows.length) rows.push([start, end]);
  return rows;
}

function ellipsize(ctx: Ctx, text: string, max: number): string {
  if (width(ctx, text) <= max) return text;
  const letters = clusters(text);
  while (letters.length && width(ctx, `${letters.join('').trimEnd()}…`) > max) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}

function titleLines(ctx: Ctx, title: string, max: number): string[] {
  const rows = wrapSpans(title, max, (start, end) => width(ctx, title.slice(start, end)));
  if (rows.length <= 2) return rows.map(([start, end]) => title.slice(start, end));
  return [title.slice(...rows[0]!), ellipsize(ctx, title.slice(rows[1]![0]), max)];
}

interface Row { line: CardLine; start: number; end: number; first: boolean; last: boolean }

function lyricRows(ctx: Ctx, lines: CardLine[], px: number, max: number): Row[] {
  font(ctx, px, -0.3);
  return lines.flatMap((line) => {
    const measure = (start: number, end: number) => {
      const inside = line.badges.filter(([a, b]) => a >= start && b <= end);
      let at = start, total = 0;
      for (const [a, b] of inside) { total += width(ctx, line.text.slice(at, a)) + px * CARD.repeatWidth; at = b; }
      return total + width(ctx, line.text.slice(at, end));
    };
    const spans = line.text.trim() ? wrapSpans(line.text, max, measure) : [[0, 0] as [number, number]];
    return spans.map(([start, end], i) => ({ line, start, end, first: i === 0, last: i === spans.length - 1 }));
  });
}

function shape(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, fill: string): void {
  shape(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function text(ctx: Ctx, value: string, x: number, y: number, fill: string, align: CanvasTextAlign = 'left'): void {
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function background(ctx: Ctx, w: number, h: number, style: (typeof STYLES)[CardStyle]): void {
  const angle = 160 * Math.PI / 180, dx = Math.sin(angle), dy = -Math.cos(angle), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const fill = ctx.createLinearGradient(w / 2 - dx * half, h / 2 - dy * half, w / 2 + dx * half, h / 2 + dy * half);
  fill.addColorStop(0, style.start); fill.addColorStop(1, style.end);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  for (const [fx, fy, reach] of [[0.88, 0.06, 0.46], [0.06, 0.96, 0.42]] as const) {
    const x = w * fx, y = h * fy;
    const radius = reach * Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, rgba(style.glow, style.glowAlpha)); glow.addColorStop(1, rgba(style.glow, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawRows(ctx: Ctx, rows: Row[], x: number, top: number, px: number, style: (typeof STYLES)[CardStyle], light: boolean): void {
  const lineH = px * CARD.lyricLine, badgeW = px * CARD.repeatWidth, badgeH = px * CARD.repeatHeight;
  rows.forEach((row, i) => {
    const rowTop = top + i * lineH, middle = rowTop + lineH / 2, group = row.line.group;
    if (group !== 'NONE') {
      const from = row.first && (group === 'START' || group === 'ALONE') ? rowTop + lineH * 0.15 : rowTop;
      const to = row.last && (group === 'END' || group === 'ALONE') ? rowTop + lineH * 0.85 : rowTop + lineH;
      ctx.fillStyle = rgba(style.accent, 0.6);
      ctx.fillRect(x - CARD.groupBarGap - CARD.groupBar, from, CARD.groupBar, to - from);
    }
    let at = row.start, cx = x;
    for (const [a, b] of row.line.badges.filter(([a, b]) => a >= row.start && b <= row.end)) {
      font(ctx, px, -0.3);
      const before = row.line.text.slice(at, a);
      text(ctx, before, cx, middle, style.text);
      cx += width(ctx, before);
      pill(ctx, cx, middle - badgeH / 2, badgeW, badgeH, badgeH / 2, rgba(style.accent, light ? 0.12 : 0.18));
      font(ctx, px * CARD.repeatText);
      text(ctx, row.line.text.slice(a, b), cx + badgeW / 2, middle, style.accent, 'center');
      cx += badgeW; at = b;
    }
    font(ctx, px, -0.3);
    text(ctx, row.line.text.slice(at, row.end), cx, middle, style.text);
  });
}

/** Draws the whole card at full size; [layer] makes a scratch canvas for the fade of text that cannot fit. */
export function drawCard(ctx: Ctx, input: CardInput, layer: () => HTMLCanvasElement): void {
  const aspect = ASPECTS[input.aspect], style = STYLES[input.style], light = input.style === 'PAPER';
  const w = aspect.width, h = aspect.height, pad = CARD.sidePad, right = w - pad;
  background(ctx, w, h, style);

  const top = aspect.padTop;
  pill(ctx, pad, top, CARD.badge, CARD.badge, CARD.badgeRadius, light ? rgba(style.accent, 0.07) : 'rgba(255, 255, 255, 0.14)');
  shape(ctx, pad + 1, top + 1, CARD.badge - 2, CARD.badge - 2, CARD.badgeRadius - 1);
  ctx.strokeStyle = light ? rgba(style.accent, 0.22) : 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const label = input.number === null ? '♪' : `#${input.number}`;
  font(ctx, badgeTextPx(label), -1);
  text(ctx, label, pad + CARD.badge / 2, top + CARD.badge / 2, style.text, 'center');

  const titleX = pad + CARD.badge + CARD.badgeGap, titleWidth = right - titleX, titleH = CARD.titlePx * CARD.titleLine;
  font(ctx, CARD.titlePx, -0.5);
  const titles = titleLines(ctx, input.title.trim(), titleWidth);
  titles.forEach((line, i) => text(ctx, line, titleX, top + 2 + (i + 0.5) * titleH, style.text));
  const subTop = top + 2 + titles.length * titleH + CARD.subtitleGap, subH = CARD.subtitlePx * 1.2;
  font(ctx, CARD.subtitlePx, 4);
  if (input.subtitle) text(ctx, ellipsize(ctx, input.subtitle, titleWidth), titleX, subTop + subH / 2, style.accent);
  const headerBottom = Math.max(top + CARD.badge, subTop + subH);

  const solfa = input.solfa?.trim();
  const rowH = solfa ? CARD.pillHeight : CARD.wordmarkPx * 1.2;
  const footerTop = h - aspect.padBottom - rowH - CARD.footerTop, rowMiddle = footerTop + CARD.footerTop + rowH / 2;
  pill(ctx, pad, footerTop, right - pad, CARD.divider, 2, rgba(style.accent, 0.45));
  font(ctx, CARD.wordmarkPx, 1);
  const wordWidth = width(ctx, input.wordmark);
  text(ctx, input.wordmark, right, rowMiddle, rgba(style.text, CARD.wordmarkAlpha), 'right');
  if (solfa) {
    font(ctx, CARD.pillPx);
    const icon = 44, shown = ellipsize(ctx, solfa, Math.max(0, right - pad - wordWidth - 24 - (28 + icon + 18 + 36)));
    const pillW = 28 + icon + 18 + width(ctx, shown) + 36;
    pill(ctx, pad, rowMiddle - CARD.pillHeight / 2, pillW, CARD.pillHeight, CARD.pillHeight / 2, light ? rgba(style.accent, 0.08) : 'rgba(255, 255, 255, 0.13)');
    ctx.save();
    ctx.translate(pad + 28, rowMiddle - icon / 2);
    ctx.scale(icon / 24, icon / 24);
    ctx.fillStyle = style.accent;
    ctx.fill(new Path2D(NOTE));
    ctx.restore();
    text(ctx, shown, pad + 28 + icon + 18, rowMiddle, style.text);
  }

  const bodyTop = headerBottom + CARD.bodyTopGap, bodyBottom = footerTop - CARD.bodyBottomGap, bodyH = Math.max(1, bodyBottom - bodyTop);
  const x = pad + CARD.indent, lines = input.lines.join('\n').trim();
  const card = lines ? cardLines(lines.split('\n'), input.badge) : [];
  const px = fitLyricPx(aspect.startPx, (size) => lyricRows(ctx, card, size, right - x).length * size * CARD.lyricLine <= bodyH);
  const rows = lyricRows(ctx, card, px, right - x), blockH = rows.length * px * CARD.lyricLine, fits = blockH <= bodyH;
  const blockTop = fits ? bodyTop + (bodyH - blockH) / 2 : bodyTop;
  const paint = (target: Ctx) => {
    const shownH = Math.min(blockH, bodyH);
    if (shownH > 20) pill(target, pad, blockTop + 10, CARD.accentBar, shownH - 20, 5, rgba(style.accent, 0.9));
    drawRows(target, rows, x, blockTop, px, style, light);
  };
  if (fits) { paint(ctx); return; }
  // Too long even at the smallest size: start at the top and fade out at the bottom instead of cutting.
  const scratch = layer();
  scratch.width = w; scratch.height = h;
  const inner = scratch.getContext('2d')!;
  inner.save(); inner.beginPath(); inner.rect(0, bodyTop, w, bodyH); inner.clip();
  paint(inner);
  const fadeH = Math.min(140, bodyH / 3), fade = inner.createLinearGradient(0, bodyBottom - fadeH, 0, bodyBottom);
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)'); fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  inner.globalCompositeOperation = 'destination-in';
  inner.fillStyle = fade;
  inner.fillRect(0, bodyBottom - fadeH, w, fadeH);
  inner.restore();
  ctx.drawImage(scratch, 0, 0);
  scratch.width = 0; scratch.height = 0;
}
