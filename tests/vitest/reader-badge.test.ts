import { describe, expect, it } from 'vitest';
import { readerBackground } from '../../src/models/readerBackground.ts';
import { readerBadgeColors, readerBadgeForPage, readerSplitBadgeColors, readerSplitBadgeForTint } from '../../src/models/readerBadge.ts';

describe('reader verse badge colors', () => {
  it.each([
    ['#FFE7F0FE', '#FF1D4ED8', '#FF0F172A', false, '#CFDDF9', '#1D4ED8'],
    ['#FAF3E3', '#9A3412', '#2B2118', false, '#EEDCCA', '#9A3412'],
    ['#070B12', '#FDE047', '#F8FAFC', true, '#38361D', '#FDE047'],
    ['#E0F2FE', '#0B50DA', '#0F172A', false, '#C6DFFA', '#0B50DA'],
    ['#0F172A', '#7EA6FF', '#F8FAFC', true, '#253455', '#7EA6FF'],
    ['#FFFFFF', '#EEEEEE', '#000000', false, '#FDFDFD', '#000000'],
  ])('composites and checks contrast for %s', (backdrop, accent, text, dark, fill, ink) => {
    expect(readerBadgeColors(backdrop, accent, text, dark)).toEqual({ fill, ink });
  });
  it('chooses the tint, Spotify midpoint and layout backdrops', () => {
    expect(readerBadgeForPage('BOOK_PAGE', null)).toBeNull();
    expect(readerBadgeForPage('MANUSCRIPT', null)).toEqual({ fill: '#EEDCCA', ink: '#9A3412' });
    expect(readerBadgeForPage('STAGE_PRO', null)).toEqual({ fill: '#38361D', ink: '#FDE047' });
    expect(readerBadgeForPage('CENTERED', readerBackground(1))).toEqual({ fill: '#C6DFFA', ink: '#0B50DA' });
  });
  it('composites split-card backdrops before checking ink contrast', () => {
    expect(readerSplitBadgeColors('#FFE7F0FE', '#88FFFFFF', '#FF1D4ED8', '#FF0F172A', false)).toEqual({ fill: '#DAE4FA', ink: '#1D4ED8' });
    expect(readerSplitBadgeColors('#FF0A0B0F', '#FF13151D', '#FF818CF8', '#FFF1F5F9', true)).toEqual({ fill: '#292D49', ink: '#F1F5F9' });
    expect(readerSplitBadgeForTint(readerBackground(1))).toEqual({ fill: '#BBD3EE', ink: '#0F172A' });
    expect(readerSplitBadgeForTint(null)).toBeNull();
  });
  it('rejects translucent or malformed inputs', () => {
    expect(() => readerBadgeColors('#80FFFFFF', '#000000', '#000000', false)).toThrow(RangeError);
    expect(() => readerBadgeColors('white', '#000000', '#000000', false)).toThrow(RangeError);
  });
});
