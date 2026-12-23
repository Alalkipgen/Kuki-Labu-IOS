import { describe, expect, it } from 'vitest';
import { ASPECTS, badgeTextPx, cardLines, fitLyricPx, storedAspect, storedStyle, STYLES, subtitle } from '../../src/ui/share/cardLayout.ts';
import { drawCard, rgba, wrapSpans, type CardInput } from '../../src/ui/share/cardRender.ts';

// A stand-in canvas: every letter is half the font size wide, and drawn text is recorded.
function canvas() {
  const drawn: { text: string; x: number; y: number; px: number }[] = [];
  const state = { font: 'bold 10px x', fade: false };
  const target = new Proxy(state as unknown as Record<string, unknown>, {
    get(obj, name: string) {
      if (name === 'measureText') return (value: string) => ({ width: [...value].length * parseFloat(String(obj.font).split(' ')[1]!) / 2 });
      if (name === 'fillText') return (text: string, x: number, y: number) => drawn.push({ text, x, y, px: parseFloat(String(obj.font).split(' ')[1]!) });
      if (name.startsWith('create')) return () => ({ addColorStop() {} });
      if (name === 'drawImage') return () => { obj.fade = true; };
      if (name in obj) return obj[name];
      return () => {};
    },
    set(obj, name: string, value) { obj[name] = value; return true; },
  });
  return { ctx: target as unknown as CanvasRenderingContext2D, drawn, state };
}
globalThis.Path2D ??= class {} as unknown as typeof Path2D;

const input = (lines: string[], extra: Partial<CardInput> = {}): CardInput => ({
  number: 39, title: 'Title', subtitle: 'BOOK · VERSE 1', solfa: 'Doh is F', lines, style: 'SPOTIFY_OCEAN',
  aspect: 'PORTRAIT', badge: (n) => `×${n}`, wordmark: 'Kuki Labu', ...extra,
});
const render = (value: CardInput) => {
  const main = canvas(), scratch = canvas();
  const layer = { width: 0, height: 0, getContext: () => scratch.ctx } as unknown as HTMLCanvasElement;
  drawCard(main.ctx, value, () => layer);
  return { main, scratch };
};

describe('lyric card layout (Android LyricCardLayoutTest)', () => {
  it('turns repeat marks into badges and knows a group', () => {
    const lines = cardLines(['Hossana (3) Chungnung', '{Hiche Pathen', 'Amen.} (2)', 'Hallelujah'], (n) => `×${n}`);
    expect(lines.map((line) => [line.text, line.badges, line.group])).toEqual([
      ['Hossana\u00a0×3 Chungnung', [[8, 10]], 'NONE'], ['Hiche Pathen', [], 'START'], ['Amen.\u00a0×2', [[6, 8]], 'END'], ['Hallelujah', [], 'NONE']]);
  });

  it('keeps sizes, the fit loop, subtitles, badge text and stored choices', () => {
    expect([ASPECTS.PORTRAIT, ASPECTS.STORY, ASPECTS.SQUARE].map((a) => [a.width, a.height, a.padTop, a.padBottom, a.startPx]))
      .toEqual([[1080, 1350, 130, 110, 66], [1080, 1920, 230, 190, 76], [1080, 1080, 96, 88, 58]]);
    expect([fitLyricPx(66, () => true), fitLyricPx(66, (px) => px <= 60), fitLyricPx(66, () => false), fitLyricPx(76, (px) => px < 30)]).toEqual([66, 60, 34, 34]);
    expect([subtitle('Houbungla', 'Verse 1'), subtitle(null, 'Chorus'), subtitle(' ', 'Chorus')]).toEqual(['HOUBUNGLA · VERSE 1', 'CHORUS', 'CHORUS']);
    expect([badgeTextPx('#2'), badgeTextPx('#99'), badgeTextPx('#247')]).toEqual([50, 50, 42]);
    expect([storedStyle(null), storedStyle('GONE'), storedStyle('PAPER'), storedAspect('WIDE'), storedAspect('STORY')])
      .toEqual(['SPOTIFY_OCEAN', 'SPOTIFY_OCEAN', 'PAPER', 'PORTRAIT', 'STORY']);
    expect(Object.keys(STYLES)).toHaveLength(8);
    expect(rgba('#38bdf8', 0x44 / 255)).toBe('rgba(56, 189, 248, 0.267)');
  });
});

describe('lyric card drawing', () => {
  it('wraps at spaces and breaks only a word wider than the line', () => {
    const measure = (text: string) => (a: number, b: number) => b - a;
    expect(wrapSpans('one two three', 7, measure('one two three')).map(([a, b]) => 'one two three'.slice(a, b))).toEqual(['one two', 'three']);
    expect(wrapSpans('abcdefgh ij', 3, measure('abcdefgh ij')).map(([a, b]) => 'abcdefgh ij'.slice(a, b))).toEqual(['abc', 'def', 'gh', 'ij']);
  });

  it('draws the header, the fitted lyrics, badges and footer', () => {
    const { main } = render(input(['{Short line (2)', 'Another line.} (3)']));
    expect(main.drawn.map((item) => item.text)).toEqual(expect.arrayContaining(['#39', 'Title', 'BOOK · VERSE 1', 'Kuki Labu', 'Doh is F', 'Short line\u00a0', '×2', '×3']));
    expect(main.drawn.find((item) => item.text === 'Short line\u00a0')!.px).toBe(66);
    expect(main.state.fade).toBe(false);
  });

  it('shrinks to the smallest size and fades text that still cannot fit', () => {
    const { main, scratch } = render(input(Array.from({ length: 60 }, (_, i) => `line ${i} of a very long section`), { aspect: 'SQUARE', solfa: null, number: null }));
    expect(scratch.drawn[0]!.px).toBe(34);
    expect(main.state.fade).toBe(true);
    expect(main.drawn.map((item) => item.text)).toContain('♪');
  });
});
