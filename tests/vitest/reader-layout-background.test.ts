import { describe, expect, it } from 'vitest';
import { readerBackground, readerTintCardFill } from '../../src/models/readerBackground.ts';
import { readerChorusFrame, readerLayoutBackground } from '../../src/models/readerLayoutBackground.ts';

describe('reader layout background', () => {
  it('uses the Spotify page colors only for that layout', () => {
    expect(readerLayoutBackground('SPOTIFY_FULL', null)).toEqual({
      canvas: 'linear-gradient(#1E3A8A, #172554, #0F172A)', text: '#F8FAFC', accent: '#93C5FD',
      meta: 'rgba(203, 213, 225, 0.8)', chorus: 'rgba(255, 255, 255, 0.12)',
    });
    expect(readerLayoutBackground('CARDED', null)).toBeNull();
  });
  it('uses the Stage Pro page colors', () => {
    expect(readerLayoutBackground('STAGE_PRO', null)).toEqual({
      canvas: '#070B12', text: '#F8FAFC', accent: '#FDE047',
      meta: 'rgba(203, 213, 225, 0.8)', chorus: '#111827',
    });
  });
  it('uses the Manuscript page colors', () => {
    expect(readerLayoutBackground('MANUSCRIPT', null)).toEqual({
      canvas: '#FAF3E3', text: '#2B2118', accent: '#9A3412', meta: '#6B5A47', chorus: '#F3E7CE',
    });
  });
  it('uses theme colors for Apple Glow unless a tint is selected', () => {
    expect(readerLayoutBackground('APPLE_GLOW', null)).toEqual({
      canvas: 'linear-gradient(var(--kl-apple-glow-top), transparent, var(--kl-apple-glow-bottom)), var(--kl-page-base)',
    });
    expect(readerLayoutBackground('APPLE_GLOW', readerBackground(1))).toBe(readerBackground(1));
  });
  it('keeps an explicitly selected reader tint on layout palettes', () => {
    const tint = readerBackground(1)!;
    expect(readerLayoutBackground('SPOTIFY_FULL', tint)).toBe(tint);
    expect(readerLayoutBackground('STAGE_PRO', tint)).toBe(tint);
    expect(readerLayoutBackground('MANUSCRIPT', tint)).toBe(tint);
  });
  it('composites split-card fill from the selected tint and ink', () => {
    expect(readerTintCardFill(readerBackground(1)!)).toBe('rgb(211, 229, 241)');
    expect(readerTintCardFill(readerBackground(5)!)).toBe('rgb(29, 37, 55)');
  });
  it('chooses the non-default chorus frame and respects tints', () => {
    expect(readerChorusFrame('BOOK_PAGE', null)).toBeNull();
    expect(readerChorusFrame('STAGE_PRO', null)).toEqual({ color: 'rgba(253, 224, 71, 0.4)' });
    expect(readerChorusFrame('MANUSCRIPT', null)).toEqual({ color: 'rgba(154, 52, 18, 0.4)' });
    expect(readerChorusFrame('STAGE_PRO', readerBackground(1))).toEqual({ color: 'transparent', width: '0px' });
  });
});
