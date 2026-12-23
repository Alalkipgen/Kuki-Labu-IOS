// ReaderScreen.kt: layout page colors; an explicit reader tint takes precedence.
import type { ReaderBackground, ReaderCanvas } from './readerBackground.ts';

const spotify: ReaderBackground = {
  canvas: 'linear-gradient(#1E3A8A, #172554, #0F172A)',
  text: '#F8FAFC', accent: '#93C5FD', meta: 'rgba(203, 213, 225, 0.8)',
  chorus: 'rgba(255, 255, 255, 0.12)',
};
const stage: ReaderBackground = {
  canvas: '#070B12', text: '#F8FAFC', accent: '#FDE047',
  meta: 'rgba(203, 213, 225, 0.8)', chorus: '#111827',
};
const manuscript: ReaderBackground = {
  canvas: '#FAF3E3', text: '#2B2118', accent: '#9A3412',
  meta: '#6B5A47', chorus: '#F3E7CE',
};
export function readerLayoutBackground(layout: string, tint: ReaderBackground | null): ReaderCanvas | null {
  return tint ?? (layout === 'SPOTIFY_FULL' ? spotify : layout === 'STAGE_PRO' ? stage : layout === 'MANUSCRIPT' ? manuscript : layout === 'APPLE_GLOW'
    ? { canvas: 'linear-gradient(var(--kl-apple-glow-top), transparent, var(--kl-apple-glow-bottom)), var(--kl-page-base)' } : null);
}
