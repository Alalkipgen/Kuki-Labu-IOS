import { describe, expect, it } from 'vitest';
import { readerBackground } from '../../src/models/readerBackground.ts';
import { readerLayoutBackground } from '../../src/models/readerLayoutBackground.ts';

describe('reader layout background', () => {
  it('uses the Spotify page colors only for that layout', () => {
    expect(readerLayoutBackground('SPOTIFY_FULL', null)).toEqual({
      canvas: 'linear-gradient(#1E3A8A, #172554, #0F172A)', text: '#F8FAFC', accent: '#93C5FD',
      meta: 'rgba(203, 213, 225, 0.8)', chorus: 'rgba(255, 255, 255, 0.12)',
    });
    expect(readerLayoutBackground('CARDED', null)).toBeNull();
  });
  it('keeps an explicitly selected reader tint on Spotify Full', () => {
    const tint = readerBackground(1)!;
    expect(readerLayoutBackground('SPOTIFY_FULL', tint)).toBe(tint);
  });
});
