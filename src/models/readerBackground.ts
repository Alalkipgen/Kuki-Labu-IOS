// ReaderPageColors.kt: Android's optional page tints and their readable ink colours.
export interface ReaderBackground { canvas: string; text: string; accent: string; meta: string; chorus: string }
// Some layouts override only the canvas and inherit the theme ink.
export type ReaderCanvas = Partial<ReaderBackground>;
const LIGHT = { text: '#0F172A', accent: '#0B50DA', meta: '#5D6788', chorus: 'rgba(11, 80, 218, 0.06)' };
const DARK = { text: '#F8FAFC', accent: '#7EA6FF', meta: '#CBD5E1', chorus: 'rgba(126, 166, 255, 0.08)' };
const pages: (ReaderBackground | null)[] = [null,
  { canvas: '#E0F2FE', ...LIGHT }, { canvas: '#EDE9FE', ...LIGHT },
  { canvas: '#FEF3C7', ...LIGHT }, { canvas: '#DCFCE7', ...LIGHT },
  { canvas: '#0F172A', ...DARK }];
export function readerBackground(value: unknown): ReaderBackground | null {
  const index = typeof value === 'number' && Number.isInteger(value) ? Math.max(0, Math.min(5, value)) : 0;
  return pages[index];
}

// ReaderPageColors.kt: 6% lyric ink composited over an opaque selected page tint.
export function readerTintCardRgb(page: ReaderBackground): [number, number, number] {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const ink = channels(page.text);
  return channels(page.canvas).map((channel, i) => Math.round(channel * 0.94 + ink[i] * 0.06)) as [number, number, number];
}
export function readerTintCardFill(page: ReaderBackground): string {
  return `rgb(${readerTintCardRgb(page).join(', ')})`;
}
